"""Comments REST endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user
from app.database import get_db
from app.models.comment import Comment
from app.models.issue import Issue
from app.models.user import User
from app.schemas.comment import CommentCreate, CommentResponse
from app.services.activity_service import log_activity
from app.services.notification_service import create_notification
from app.utils.enums import NotificationType

router = APIRouter(prefix="/api/issues/{issue_id}/comments", tags=["Comments"])


@router.post("", response_model=CommentResponse, status_code=status.HTTP_201_CREATED)
def add_comment(
    issue_id: int,
    payload: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    issue = db.get(Issue, issue_id)
    if not issue:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found."
        )

    comment = Comment(
        issue_id=issue_id,
        author_id=current_user.id,
        content=payload.content.strip(),
    )
    db.add(comment)
    db.flush()

    log_activity(
        db,
        user_id=current_user.id,
        project_id=issue.project_id,
        issue_id=issue.id,
        action="comment_added",
        entity_type="comment",
        description=f"Commented on {issue.issue_key}",
    )

    recipients = {issue.reporter_id}
    if issue.assignee_id:
        recipients.add(issue.assignee_id)
    recipients.discard(current_user.id)

    preview = comment.content[:90] + ("..." if len(comment.content) > 90 else "")
    for uid in recipients:
        create_notification(
            db,
            user_id=uid,
            title=f"New comment on {issue.issue_key}",
            message=f"{current_user.full_name}: {preview}",
            notification_type=NotificationType.COMMENT,
            issue_id=issue.id,
            project_id=issue.project_id,
        )

    db.commit()
    loaded = db.scalars(
        select(Comment)
        .options(joinedload(Comment.author))
        .where(Comment.id == comment.id)
    ).first()
    return CommentResponse.model_validate(loaded)


@router.get("", response_model=list[CommentResponse])
def list_comments(
    issue_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    if not db.get(Issue, issue_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Issue not found."
        )
    stmt = (
        select(Comment)
        .options(joinedload(Comment.author))
        .where(Comment.issue_id == issue_id)
        .order_by(Comment.created_at.asc())
    )
    return db.scalars(stmt).all()
