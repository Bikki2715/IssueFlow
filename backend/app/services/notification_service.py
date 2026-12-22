"""In-app notification helper service."""

from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.issue import Issue
from app.models.notification import Notification
from app.utils.enums import IssueStatus, NotificationType

RESOLVED_STATUSES = {IssueStatus.RESOLVED.value, IssueStatus.CLOSED.value}


def create_notification(
    db: Session,
    *,
    user_id: int,
    title: str,
    message: str,
    notification_type: NotificationType | str = NotificationType.INFO,
    issue_id: int | None = None,
    project_id: int | None = None,
) -> Notification:
    """Create and stage a notification for a user."""
    notif_type = (
        notification_type.value
        if isinstance(notification_type, NotificationType)
        else notification_type
    )
    notification = Notification(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notif_type,
        issue_id=issue_id,
        project_id=project_id,
    )
    db.add(notification)
    return notification


def generate_due_date_notifications(db: Session, user_id: int) -> int:
    """Generate approaching-deadline and overdue alerts for the user's open assigned issues."""
    today = date.today()
    soon = today + timedelta(days=2)

    issues = db.scalars(
        select(Issue).where(
            Issue.assignee_id == user_id,
            Issue.due_date.is_not(None),
            Issue.status.notin_(RESOLVED_STATUSES),
            Issue.due_date <= soon,
        )
    ).all()

    created_count = 0
    for issue in issues:
        if issue.due_date < today:
            notif_type = NotificationType.OVERDUE.value
            title = f"Overdue: {issue.issue_key}"
            message = f"'{issue.title}' was due on {issue.due_date.isoformat()}."
        else:
            notif_type = NotificationType.DEADLINE.value
            title = f"Due Soon: {issue.issue_key}"
            message = f"'{issue.title}' is due on {issue.due_date.isoformat()}."

        exists = db.scalar(
            select(Notification.id).where(
                Notification.user_id == user_id,
                Notification.issue_id == issue.id,
                Notification.notification_type == notif_type,
                Notification.title == title,
            )
        )
        if not exists:
            create_notification(
                db,
                user_id=user_id,
                title=title,
                message=message,
                notification_type=notif_type,
                issue_id=issue.id,
                project_id=issue.project_id,
            )
            created_count += 1

    if created_count:
        db.commit()
    return created_count
