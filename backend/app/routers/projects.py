"""Project management REST endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user, require_roles
from app.database import get_db
from app.models.issue import Issue
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.schemas.project import (
    ProjectCreate,
    ProjectMemberInput,
    ProjectResponse,
    ProjectStats,
    ProjectUpdate,
)
from app.services.activity_service import log_activity
from app.services.notification_service import create_notification
from app.utils.enums import IssueStatus, NotificationType, UserRole

router = APIRouter(prefix="/api/projects", tags=["Projects"])

DONE_STATUSES = {IssueStatus.RESOLVED.value, IssueStatus.CLOSED.value}


def _compute_project_stats(issues: list[Issue]) -> ProjectStats:
    today = date.today()
    total = len(issues)
    open_cnt = sum(1 for i in issues if i.status == IssueStatus.OPEN.value)
    in_prog_cnt = sum(
        1
        for i in issues
        if i.status in {IssueStatus.IN_PROGRESS.value, IssueStatus.IN_REVIEW.value}
    )
    resolved_cnt = sum(1 for i in issues if i.status == IssueStatus.RESOLVED.value)
    closed_cnt = sum(1 for i in issues if i.status == IssueStatus.CLOSED.value)
    overdue_cnt = sum(
        1
        for i in issues
        if i.due_date and i.due_date < today and i.status not in DONE_STATUSES
    )
    completion = round(((resolved_cnt + closed_cnt) / total) * 100, 1) if total else 0.0
    return ProjectStats(
        total_issues=total,
        open_issues=open_cnt,
        in_progress_issues=in_prog_cnt,
        resolved_issues=resolved_cnt,
        closed_issues=closed_cnt,
        overdue_issues=overdue_cnt,
        completion_rate=completion,
    )


def _load_project_or_404(db: Session, project_id: int) -> Project:
    stmt = (
        select(Project)
        .options(
            joinedload(Project.manager),
            joinedload(Project.created_by),
            joinedload(Project.members).joinedload(ProjectMember.user),
            joinedload(Project.issues),
        )
        .where(Project.id == project_id)
    )
    project = db.scalars(stmt).unique().first()
    if not project:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Project not found."
        )
    return project


def _serialize_project(project: Project) -> ProjectResponse:
    data = ProjectResponse.model_validate(project)
    data.stats = _compute_project_stats(project.issues)
    return data


def _can_manage_project(user: User, project: Project) -> bool:
    if user.role == UserRole.ADMIN.value:
        return True
    if user.role == UserRole.PROJECT_MANAGER.value and (
        project.manager_id == user.id or project.created_by_id == user.id
    ):
        return True
    return False


@router.post("", response_model=ProjectResponse, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.ADMIN, UserRole.PROJECT_MANAGER)
    ),
):
    project_key = payload.key.upper().strip()
    if db.scalar(select(Project.id).where(Project.key == project_key)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A project with key '{project_key}' already exists.",
        )

    manager_id = payload.manager_id or current_user.id
    manager = db.get(User, manager_id)
    if not manager:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assigned project manager not found.",
        )

    project = Project(
        key=project_key,
        name=payload.name.strip(),
        description=payload.description.strip(),
        start_date=payload.start_date,
        end_date=payload.end_date,
        status=payload.status.value,
        manager_id=manager_id,
        created_by_id=current_user.id,
    )
    db.add(project)
    db.flush()

    member_user_ids = {current_user.id, manager_id}
    member_user_ids.update(payload.member_ids)
    valid_users = db.scalars(
        select(User).where(User.id.in_(member_user_ids))
    ).all()
    for user in valid_users:
        member_role = "Manager" if user.id == manager_id else "Member"
        db.add(
            ProjectMember(
                project_id=project.id,
                user_id=user.id,
                member_role=member_role,
            )
        )
        if user.id != current_user.id:
            create_notification(
                db,
                user_id=user.id,
                title=f"Added to project: {project.name}",
                message=f"{current_user.full_name} added you to {project.key} ({project.name}).",
                notification_type=NotificationType.PROJECT,
                project_id=project.id,
            )

    log_activity(
        db,
        user_id=current_user.id,
        project_id=project.id,
        action="project_created",
        entity_type="project",
        description=f"Created project {project.key} - {project.name}",
    )

    db.commit()
    return _serialize_project(_load_project_or_404(db, project.id))


@router.get("", response_model=list[ProjectResponse])
def list_projects(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    stmt = select(Project).options(
        joinedload(Project.manager),
        joinedload(Project.created_by),
        joinedload(Project.members).joinedload(ProjectMember.user),
        joinedload(Project.issues),
    )
    if status_filter:
        stmt = stmt.where(Project.status == status_filter)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            Project.name.ilike(pattern) | Project.key.ilike(pattern)
        )
    stmt = stmt.order_by(Project.created_at.desc())
    projects = db.scalars(stmt).unique().all()
    return [_serialize_project(p) for p in projects]


@router.get("/{project_id}", response_model=ProjectResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    return _serialize_project(_load_project_or_404(db, project_id))


@router.put("/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _load_project_or_404(db, project_id)
    if not _can_manage_project(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators or the assigned project manager can update this project.",
        )

    new_start = payload.start_date if payload.start_date is not None else project.start_date
    new_end = payload.end_date if payload.end_date is not None else project.end_date
    if new_start and new_end and new_end < new_start:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="End date cannot be earlier than start date.",
        )

    if payload.name is not None:
        project.name = payload.name.strip()
    if payload.description is not None:
        project.description = payload.description.strip()
    if payload.start_date is not None:
        project.start_date = payload.start_date
    if payload.end_date is not None:
        project.end_date = payload.end_date
    if payload.status is not None and payload.status.value != project.status:
        old_status = project.status
        project.status = payload.status.value
        log_activity(
            db,
            user_id=current_user.id,
            project_id=project.id,
            action="project_status_changed",
            entity_type="project",
            field_name="status",
            old_value=old_status,
            new_value=project.status,
            description=f"Changed project {project.key} status from {old_status} to {project.status}",
        )
    if payload.manager_id is not None:
        if not db.get(User, payload.manager_id):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Assigned project manager not found.",
            )
        project.manager_id = payload.manager_id

    if payload.member_ids is not None:
        target_ids = set(payload.member_ids)
        if project.manager_id:
            target_ids.add(project.manager_id)
        existing_map = {m.user_id: m for m in project.members}
        for uid, member in list(existing_map.items()):
            if uid not in target_ids:
                db.delete(member)
        for uid in target_ids:
            if uid not in existing_map and db.get(User, uid):
                db.add(
                    ProjectMember(
                        project_id=project.id,
                        user_id=uid,
                        member_role="Manager" if uid == project.manager_id else "Member",
                    )
                )

    log_activity(
        db,
        user_id=current_user.id,
        project_id=project.id,
        action="project_updated",
        entity_type="project",
        description=f"Updated project {project.key} - {project.name}",
    )

    db.commit()
    return _serialize_project(_load_project_or_404(db, project.id))


@router.post(
    "/{project_id}/members",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_project_member(
    project_id: int,
    payload: ProjectMemberInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _load_project_or_404(db, project_id)
    if not _can_manage_project(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators or the project manager can add members.",
        )

    user = db.get(User, payload.user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )

    exists = db.scalar(
        select(ProjectMember.id).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == payload.user_id,
        )
    )
    if exists:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this project.",
        )

    db.add(
        ProjectMember(
            project_id=project_id,
            user_id=payload.user_id,
            member_role=payload.member_role,
        )
    )
    create_notification(
        db,
        user_id=user.id,
        title=f"Added to project: {project.name}",
        message=f"{current_user.full_name} added you to {project.key}.",
        notification_type=NotificationType.PROJECT,
        project_id=project.id,
    )
    log_activity(
        db,
        user_id=current_user.id,
        project_id=project.id,
        action="member_added",
        entity_type="project",
        description=f"Added {user.full_name} to {project.key}",
    )
    db.commit()
    return _serialize_project(_load_project_or_404(db, project_id))


@router.delete("/{project_id}/members/{user_id}", response_model=ProjectResponse)
def remove_project_member(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _load_project_or_404(db, project_id)
    if not _can_manage_project(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators or the project manager can remove members.",
        )

    member = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Project member not found."
        )

    db.delete(member)
    log_activity(
        db,
        user_id=current_user.id,
        project_id=project.id,
        action="member_removed",
        entity_type="project",
        description=f"Removed user #{user_id} from {project.key}",
    )
    db.commit()
    return _serialize_project(_load_project_or_404(db, project_id))


@router.delete("/{project_id}", status_code=status.HTTP_200_OK)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    project = _load_project_or_404(db, project_id)
    if not _can_manage_project(current_user, project):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators or the assigned project manager can delete this project.",
        )

    name = project.name
    db.delete(project)
    db.commit()
    return {"message": f"Project '{name}' deleted successfully."}
