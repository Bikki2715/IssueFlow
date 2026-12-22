"""Issue management REST endpoints."""

from datetime import date
import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import asc, case, desc, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.database import get_db
from app.models.activity import ActivityLog
from app.models.comment import Comment
from app.models.issue import Issue
from app.models.project import Project
from app.models.user import User
from app.schemas.issue import (
    IssueAssignPatch,
    IssueCreate,
    IssueDetailResponse,
    IssueResponse,
    IssueStatusPatch,
    IssueUpdate,
    PaginatedIssuesResponse,
)
from app.services.activity_service import log_activity
from app.services.notification_service import create_notification
from app.utils.enums import IssuePriority, IssueStatus, NotificationType, UserRole

router = APIRouter(prefix="/api/issues", tags=["Issues"])

DONE_STATUSES = {IssueStatus.RESOLVED.value, IssueStatus.CLOSED.value}


def _generate_issue_key(db: Session, project: Project) -> str:
    existing_keys = db.scalars(
        select(Issue.issue_key).where(Issue.project_id == project.id)
    ).all()
    max_num = 0
    prefix = f"{project.key}-"
    for key in existing_keys:
        if key.startswith(prefix):
            suffix = key[len(prefix) :]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"{project.key}-{max_num + 1}"


def _serialize_issue(issue: Issue, comments_count: int | None = None) -> IssueResponse:
    today = date.today()
    resp = IssueResponse.model_validate(issue)
    resp.is_overdue = bool(
        issue.due_date and issue.due_date < today and issue.status not in DONE_STATUSES
    )
    resp.comments_count = (
        comments_count if comments_count is not None else len(issue.comments)
    )
    return resp


def _load_issue_or_404(db: Session, issue_id: int) -> Issue:
    stmt = (
        select(Issue)
        .options(
            joinedload(Issue.project),
            joinedload(Issue.reporter),
            joinedload(Issue.assignee),
            joinedload(Issue.comments),
            joinedload(Issue.activities).joinedload(ActivityLog.user),
        )
        .where(Issue.id == issue_id)
    )
    issue = db.scalars(stmt).unique().first()
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found."
        )
    return issue


@router.post("", response_model=IssueDetailResponse, status_code=status.HTTP_201_CREATED)
def create_issue(
    payload: IssueCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = db.get(Project, payload.project_id)
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Project not found."
        )

    assignee = None
    if payload.assignee_id is not None:
        assignee = db.get(User, payload.assignee_id)
        if not assignee:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found."
            )

    issue = Issue(
        issue_key=_generate_issue_key(db, project),
        title=payload.title.strip(),
        description=payload.description.strip(),
        project_id=project.id,
        issue_type=payload.issue_type.value,
        priority=payload.priority.value,
        status=payload.status.value,
        reporter_id=current_user.id,
        assignee_id=payload.assignee_id,
        due_date=payload.due_date,
    )
    db.add(issue)
    db.flush()

    log_activity(
        db,
        user_id=current_user.id,
        project_id=project.id,
        issue_id=issue.id,
        action="issue_created",
        entity_type="issue",
        description=f"Created {issue.issue_key}: {issue.title}",
    )

    if assignee and assignee.id != current_user.id:
        create_notification(
            db,
            user_id=assignee.id,
            title=f"Assigned: {issue.issue_key}",
            message=f"{current_user.full_name} assigned you '{issue.title}'.",
            notification_type=NotificationType.ASSIGNMENT,
            issue_id=issue.id,
            project_id=project.id,
        )

    db.commit()
    loaded = _load_issue_or_404(db, issue.id)
    detail = IssueDetailResponse.model_validate(_serialize_issue(loaded))
    detail.activities = loaded.activities
    return detail


@router.get("", response_model=PaginatedIssuesResponse)
def list_issues(
    search: str | None = Query(default=None),
    project_id: int | None = Query(default=None),
    assignee_id: int | None = Query(default=None),
    reporter_id: int | None = Query(default=None),
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    issue_type: str | None = Query(default=None),
    overdue_only: bool = Query(default=False),
    sort_by: str = Query(
        default="created_at",
        pattern=r"^(created_at|updated_at|due_date|priority|title|status)$",
    ),
    sort_dir: str = Query(default="desc", pattern=r"^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    filters = []
    if search:
        pattern = f"%{search.strip()}%"
        filters.append(
            Issue.title.ilike(pattern) | Issue.issue_key.ilike(pattern)
        )
    if project_id is not None:
        filters.append(Issue.project_id == project_id)
    if assignee_id is not None:
        filters.append(Issue.assignee_id == assignee_id)
    if reporter_id is not None:
        filters.append(Issue.reporter_id == reporter_id)
    if status_filter:
        filters.append(Issue.status == status_filter)
    if priority:
        filters.append(Issue.priority == priority)
    if issue_type:
        filters.append(Issue.issue_type == issue_type)
    if overdue_only:
        filters.append(Issue.due_date.is_not(None))
        filters.append(Issue.due_date < date.today())
        filters.append(Issue.status.notin_(DONE_STATUSES))

    count_stmt = select(func.count(Issue.id)).where(*filters)
    total = db.scalar(count_stmt) or 0
    total_pages = max(1, math.ceil(total / page_size))

    priority_rank = case(
        (Issue.priority == IssuePriority.CRITICAL.value, 4),
        (Issue.priority == IssuePriority.HIGH.value, 3),
        (Issue.priority == IssuePriority.MEDIUM.value, 2),
        (Issue.priority == IssuePriority.LOW.value, 1),
        else_=0,
    )
    sort_map = {
        "created_at": Issue.created_at,
        "updated_at": Issue.updated_at,
        "due_date": Issue.due_date,
        "priority": priority_rank,
        "title": Issue.title,
        "status": Issue.status,
    }
    col = sort_map[sort_by]
    order_clause = asc(col) if sort_dir == "asc" else desc(col)

    stmt = (
        select(Issue)
        .options(
            joinedload(Issue.project),
            joinedload(Issue.reporter),
            joinedload(Issue.assignee),
        )
        .where(*filters)
        .order_by(order_clause, Issue.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    issues = db.scalars(stmt).unique().all()

    issue_ids = [i.id for i in issues]
    comment_counts: dict[int, int] = {}
    if issue_ids:
        rows = db.execute(
            select(Comment.issue_id, func.count(Comment.id))
            .where(Comment.issue_id.in_(issue_ids))
            .group_by(Comment.issue_id)
        ).all()
        comment_counts = {row[0]: row[1] for row in rows}

    items = [
        _serialize_issue(issue, comments_count=comment_counts.get(issue.id, 0))
        for issue in issues
    ]

    return PaginatedIssuesResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{issue_id}", response_model=IssueDetailResponse)
def get_issue(
    issue_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    loaded = _load_issue_or_404(db, issue_id)
    detail = IssueDetailResponse.model_validate(_serialize_issue(loaded))
    detail.activities = loaded.activities
    return detail


@router.put("/{issue_id}", response_model=IssueDetailResponse)
def update_issue(
    issue_id: int,
    payload: IssueUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = _load_issue_or_404(db, issue_id)
    provided = payload.model_fields_set

    if "project_id" in provided and payload.project_id is not None:
        if payload.project_id != issue.project_id:
            new_project = db.get(Project, payload.project_id)
            if not new_project:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Target project not found.",
                )
            old_project_id = issue.project_id
            issue.project_id = new_project.id
            issue.issue_key = _generate_issue_key(db, new_project)
            log_activity(
                db,
                user_id=current_user.id,
                project_id=issue.project_id,
                issue_id=issue.id,
                action="issue_moved",
                entity_type="issue",
                field_name="project_id",
                old_value=str(old_project_id),
                new_value=str(new_project.id),
                description=f"Moved issue to {new_project.key} ({issue.issue_key})",
            )

    if "title" in provided and payload.title is not None and payload.title.strip() != issue.title:
        old = issue.title
        issue.title = payload.title.strip()
        log_activity(
            db,
            user_id=current_user.id,
            project_id=issue.project_id,
            issue_id=issue.id,
            action="issue_updated",
            entity_type="issue",
            field_name="title",
            old_value=old,
            new_value=issue.title,
            description=f"Updated title of {issue.issue_key}",
        )

    if "description" in provided and payload.description is not None:
        if payload.description.strip() != issue.description:
            issue.description = payload.description.strip()
            log_activity(
                db,
                user_id=current_user.id,
                project_id=issue.project_id,
                issue_id=issue.id,
                action="issue_updated",
                entity_type="issue",
                field_name="description",
                description=f"Updated description of {issue.issue_key}",
            )

    if "issue_type" in provided and payload.issue_type is not None:
        new_type = payload.issue_type.value
        if new_type != issue.issue_type:
            old = issue.issue_type
            issue.issue_type = new_type
            log_activity(
                db,
                user_id=current_user.id,
                project_id=issue.project_id,
                issue_id=issue.id,
                action="issue_updated",
                entity_type="issue",
                field_name="issue_type",
                old_value=old,
                new_value=new_type,
                description=f"Changed type of {issue.issue_key} from {old} to {new_type}",
            )

    if "priority" in provided and payload.priority is not None:
        new_priority = payload.priority.value
        if new_priority != issue.priority:
            old = issue.priority
            issue.priority = new_priority
            log_activity(
                db,
                user_id=current_user.id,
                project_id=issue.project_id,
                issue_id=issue.id,
                action="priority_changed",
                entity_type="issue",
                field_name="priority",
                old_value=old,
                new_value=new_priority,
                description=f"Changed priority of {issue.issue_key} from {old} to {new_priority}",
            )

    if "status" in provided and payload.status is not None:
        new_status = payload.status.value
        if new_status != issue.status:
            old = issue.status
            issue.status = new_status
            log_activity(
                db,
                user_id=current_user.id,
                project_id=issue.project_id,
                issue_id=issue.id,
                action="status_changed",
                entity_type="issue",
                field_name="status",
                old_value=old,
                new_value=new_status,
                description=f"Changed status of {issue.issue_key} from {old} to {new_status}",
            )
            recipients = {issue.reporter_id}
            if issue.assignee_id:
                recipients.add(issue.assignee_id)
            recipients.discard(current_user.id)
            for uid in recipients:
                create_notification(
                    db,
                    user_id=uid,
                    title=f"Status updated: {issue.issue_key}",
                    message=f"{current_user.full_name} moved '{issue.title}' to {new_status}.",
                    notification_type=NotificationType.STATUS,
                    issue_id=issue.id,
                    project_id=issue.project_id,
                )

    if "due_date" in provided and payload.due_date != issue.due_date:
        old = issue.due_date.isoformat() if issue.due_date else "None"
        new = payload.due_date.isoformat() if payload.due_date else "None"
        issue.due_date = payload.due_date
        log_activity(
            db,
            user_id=current_user.id,
            project_id=issue.project_id,
            issue_id=issue.id,
            action="due_date_changed",
            entity_type="issue",
            field_name="due_date",
            old_value=old,
            new_value=new,
            description=f"Changed due date of {issue.issue_key} from {old} to {new}",
        )

    if "assignee_id" in provided and payload.assignee_id != issue.assignee_id:
        old_name = issue.assignee.full_name if issue.assignee else "Unassigned"
        new_assignee = None
        if payload.assignee_id is not None:
            new_assignee = db.get(User, payload.assignee_id)
            if not new_assignee:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found."
                )
        issue.assignee_id = payload.assignee_id
        new_name = new_assignee.full_name if new_assignee else "Unassigned"
        log_activity(
            db,
            user_id=current_user.id,
            project_id=issue.project_id,
            issue_id=issue.id,
            action="issue_assigned",
            entity_type="issue",
            field_name="assignee",
            old_value=old_name,
            new_value=new_name,
            description=f"Assigned {issue.issue_key} to {new_name}",
        )
        if new_assignee and new_assignee.id != current_user.id:
            create_notification(
                db,
                user_id=new_assignee.id,
                title=f"Assigned: {issue.issue_key}",
                message=f"{current_user.full_name} assigned you '{issue.title}'.",
                notification_type=NotificationType.ASSIGNMENT,
                issue_id=issue.id,
                project_id=issue.project_id,
            )

    db.commit()
    loaded = _load_issue_or_404(db, issue.id)
    detail = IssueDetailResponse.model_validate(_serialize_issue(loaded))
    detail.activities = loaded.activities
    return detail


@router.patch("/{issue_id}/status", response_model=IssueDetailResponse)
def patch_issue_status(
    issue_id: int,
    payload: IssueStatusPatch,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = _load_issue_or_404(db, issue_id)
    new_status = payload.status.value
    if new_status != issue.status:
        old_status = issue.status
        issue.status = new_status
        log_activity(
            db,
            user_id=current_user.id,
            project_id=issue.project_id,
            issue_id=issue.id,
            action="status_changed",
            entity_type="issue",
            field_name="status",
            old_value=old_status,
            new_value=new_status,
            description=f"Changed status of {issue.issue_key} from {old_status} to {new_status}",
        )
        recipients = {issue.reporter_id}
        if issue.assignee_id:
            recipients.add(issue.assignee_id)
        recipients.discard(current_user.id)
        for uid in recipients:
            create_notification(
                db,
                user_id=uid,
                title=f"Status updated: {issue.issue_key}",
                message=f"{current_user.full_name} moved '{issue.title}' from {old_status} to {new_status}.",
                notification_type=NotificationType.STATUS,
                issue_id=issue.id,
                project_id=issue.project_id,
            )
        db.commit()
    loaded = _load_issue_or_404(db, issue.id)
    detail = IssueDetailResponse.model_validate(_serialize_issue(loaded))
    detail.activities = loaded.activities
    return detail


@router.patch("/{issue_id}/assign", response_model=IssueDetailResponse)
def patch_issue_assign(
    issue_id: int,
    payload: IssueAssignPatch,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = _load_issue_or_404(db, issue_id)
    new_assignee = None
    if payload.assignee_id is not None:
        new_assignee = db.get(User, payload.assignee_id)
        if not new_assignee:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="Assignee not found."
            )

    if payload.assignee_id != issue.assignee_id:
        old_name = issue.assignee.full_name if issue.assignee else "Unassigned"
        new_name = new_assignee.full_name if new_assignee else "Unassigned"
        issue.assignee_id = payload.assignee_id
        log_activity(
            db,
            user_id=current_user.id,
            project_id=issue.project_id,
            issue_id=issue.id,
            action="issue_assigned",
            entity_type="issue",
            field_name="assignee",
            old_value=old_name,
            new_value=new_name,
            description=f"Assigned {issue.issue_key} to {new_name}",
        )
        if new_assignee and new_assignee.id != current_user.id:
            create_notification(
                db,
                user_id=new_assignee.id,
                title=f"Assigned: {issue.issue_key}",
                message=f"{current_user.full_name} assigned you '{issue.title}'.",
                notification_type=NotificationType.ASSIGNMENT,
                issue_id=issue.id,
                project_id=issue.project_id,
            )
        db.commit()

    loaded = _load_issue_or_404(db, issue.id)
    detail = IssueDetailResponse.model_validate(_serialize_issue(loaded))
    detail.activities = loaded.activities
    return detail


@router.delete("/{issue_id}", status_code=status.HTTP_200_OK)
def delete_issue(
    issue_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = _load_issue_or_404(db, issue_id)
    is_admin = current_user.role == UserRole.ADMIN.value
    is_pm = current_user.role == UserRole.PROJECT_MANAGER.value and (
        issue.project.manager_id == current_user.id
        or issue.project.created_by_id == current_user.id
    )
    is_reporter = issue.reporter_id == current_user.id

    if not (is_admin or is_pm or is_reporter):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete this issue.",
        )

    issue_key = issue.issue_key
    db.delete(issue)
    db.commit()
    return {"message": f"Issue {issue_key} deleted successfully."}
