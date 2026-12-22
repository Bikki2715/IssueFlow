"""Dashboard analytics and activity REST endpoints."""

from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.database import get_db
from app.models.activity import ActivityLog
from app.models.issue import Issue
from app.models.project import Project
from app.models.user import User
from app.schemas.dashboard import (
    DashboardStatsResponse,
    DistributionItem,
    ProjectProgressItem,
)
from app.schemas.issue import ActivityLogResponse
from app.utils.enums import (
    IssuePriority,
    IssueStatus,
    IssueType,
    ProjectStatus,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

DONE_STATUSES = {IssueStatus.RESOLVED.value, IssueStatus.CLOSED.value}


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    today = date.today()
    projects = db.scalars(select(Project).options(joinedload(Project.issues))).unique().all()
    issues = db.scalars(select(Issue)).all()

    open_issues = sum(1 for i in issues if i.status == IssueStatus.OPEN.value)
    in_progress_issues = sum(
        1 for i in issues if i.status == IssueStatus.IN_PROGRESS.value
    )
    in_review_issues = sum(
        1 for i in issues if i.status == IssueStatus.IN_REVIEW.value
    )
    resolved_issues = sum(1 for i in issues if i.status == IssueStatus.RESOLVED.value)
    closed_issues = sum(1 for i in issues if i.status == IssueStatus.CLOSED.value)
    overdue_issues = sum(
        1
        for i in issues
        if i.due_date and i.due_date < today and i.status not in DONE_STATUSES
    )
    my_assigned_issues = sum(
        1
        for i in issues
        if i.assignee_id == current_user.id and i.status not in DONE_STATUSES
    )

    priority_distribution = [
        DistributionItem(
            name=p.value,
            value=sum(1 for i in issues if i.priority == p.value),
        )
        for p in IssuePriority
    ]
    status_distribution = [
        DistributionItem(
            name=s.value,
            value=sum(1 for i in issues if i.status == s.value),
        )
        for s in IssueStatus
    ]
    type_distribution = [
        DistributionItem(
            name=t.value,
            value=sum(1 for i in issues if i.issue_type == t.value),
        )
        for t in IssueType
    ]

    project_progress: list[ProjectProgressItem] = []
    for p in projects:
        p_issues = p.issues
        total_p = len(p_issues)
        p_open = sum(1 for i in p_issues if i.status == IssueStatus.OPEN.value)
        p_in_prog = sum(
            1
            for i in p_issues
            if i.status in {IssueStatus.IN_PROGRESS.value, IssueStatus.IN_REVIEW.value}
        )
        p_res = sum(1 for i in p_issues if i.status == IssueStatus.RESOLVED.value)
        p_closed = sum(1 for i in p_issues if i.status == IssueStatus.CLOSED.value)
        completion = round(((p_res + p_closed) / total_p) * 100, 1) if total_p else 0.0
        project_progress.append(
            ProjectProgressItem(
                project_id=p.id,
                project_key=p.key,
                project_name=p.name,
                status=p.status,
                total_issues=total_p,
                open_issues=p_open,
                in_progress_issues=p_in_prog,
                resolved_issues=p_res,
                closed_issues=p_closed,
                completion_rate=completion,
            )
        )

    return DashboardStatsResponse(
        total_projects=len(projects),
        active_projects=sum(
            1 for p in projects if p.status == ProjectStatus.ACTIVE.value
        ),
        total_issues=len(issues),
        open_issues=open_issues,
        in_progress_issues=in_progress_issues,
        in_review_issues=in_review_issues,
        resolved_issues=resolved_issues,
        closed_issues=closed_issues,
        overdue_issues=overdue_issues,
        my_assigned_issues=my_assigned_issues,
        priority_distribution=priority_distribution,
        status_distribution=status_distribution,
        type_distribution=type_distribution,
        project_progress=project_progress,
    )


@router.get("/activity", response_model=list[ActivityLogResponse])
def get_dashboard_activity(
    limit: int = Query(default=20, ge=1, le=100),
    project_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    stmt = select(ActivityLog).options(joinedload(ActivityLog.user))
    if project_id is not None:
        stmt = stmt.where(ActivityLog.project_id == project_id)
    stmt = stmt.order_by(ActivityLog.created_at.desc()).limit(limit)
    return db.scalars(stmt).all()
