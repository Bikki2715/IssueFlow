"""Activity logging helper service."""

from sqlalchemy.orm import Session

from app.models.activity import ActivityLog


def log_activity(
    db: Session,
    *,
    user_id: int | None,
    action: str,
    entity_type: str,
    description: str,
    project_id: int | None = None,
    issue_id: int | None = None,
    field_name: str | None = None,
    old_value: str | None = None,
    new_value: str | None = None,
) -> ActivityLog:
    """Create and stage an activity log entry within the current transaction."""
    entry = ActivityLog(
        user_id=user_id,
        project_id=project_id,
        issue_id=issue_id,
        action=action,
        entity_type=entity_type,
        field_name=field_name,
        old_value=str(old_value) if old_value is not None else None,
        new_value=str(new_value) if new_value is not None else None,
        description=description,
    )
    db.add(entry)
    return entry
