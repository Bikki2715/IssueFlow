"""User management REST endpoints."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, require_roles
from app.database import get_db
from app.models.comment import Comment
from app.models.issue import Issue
from app.models.project import Project
from app.models.user import User
from app.schemas.user import UserResponse, UserUpdate
from app.utils.enums import UserRole

router = APIRouter(prefix="/api/users", tags=["Users"])


@router.get("", response_model=list[UserResponse])
def list_users(
    include_inactive: bool = Query(default=False),
    role: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    stmt = select(User)
    if not (include_inactive and current_user.role == UserRole.ADMIN.value):
        stmt = stmt.where(User.is_active.is_(True))
    if role:
        stmt = stmt.where(User.role == role)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            User.full_name.ilike(pattern) | User.email.ilike(pattern)
        )
    stmt = stmt.order_by(User.full_name.asc())
    return db.scalars(stmt).all()


@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int,
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )
    return user


@router.put("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )

    is_admin = current_user.role == UserRole.ADMIN.value
    is_self = current_user.id == user_id

    if not is_admin and not is_self:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own profile.",
        )

    if (payload.role is not None or payload.is_active is not None) and not is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can change user roles or account status.",
        )

    if is_admin and is_self and payload.is_active is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own account.",
        )

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    if payload.job_title is not None:
        user.job_title = payload.job_title.strip() or None
    if payload.avatar_color is not None:
        user.avatar_color = payload.avatar_color.strip()
    if payload.role is not None and is_admin:
        user.role = payload.role.value
    if payload.is_active is not None and is_admin:
        user.is_active = payload.is_active

    db.commit()
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=status.HTTP_200_OK)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN)),
):
    if current_user.id == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own administrator account.",
        )

    user = db.get(User, user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )

    has_projects = (
        db.scalar(
            select(func.count(Project.id)).where(Project.created_by_id == user_id)
        )
        or 0
    )
    has_reported = (
        db.scalar(select(func.count(Issue.id)).where(Issue.reporter_id == user_id)) or 0
    )
    has_comments = (
        db.scalar(select(func.count(Comment.id)).where(Comment.author_id == user_id))
        or 0
    )

    if has_projects or has_reported or has_comments:
        user.is_active = False
        db.commit()
        return {
            "message": "User has linked history and was deactivated instead of deleted.",
            "deleted": False,
            "deactivated": True,
        }

    db.delete(user)
    db.commit()
    return {
        "message": "User deleted successfully.",
        "deleted": True,
        "deactivated": False,
    }
