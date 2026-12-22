"""Issue ORM model."""

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.models.base import utc_now
from app.utils.enums import IssuePriority, IssueStatus, IssueType


class Issue(Base):
    __tablename__ = "issues"
    __table_args__ = (
        Index("ix_issues_project_status", "project_id", "status"),
        Index("ix_issues_assignee_status", "assignee_id", "status"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    issue_key: Mapped[str] = mapped_column(
        String(30), unique=True, index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(220), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    issue_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default=IssueType.TASK.value, index=True
    )
    priority: Mapped[str] = mapped_column(
        String(40), nullable=False, default=IssuePriority.MEDIUM.value, index=True
    )
    status: Mapped[str] = mapped_column(
        String(40), nullable=False, default=IssueStatus.OPEN.value, index=True
    )
    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True
    )
    reporter_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    assignee_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=utc_now, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, nullable=False, default=utc_now, onupdate=utc_now
    )

    project = relationship("Project", back_populates="issues")
    reporter = relationship(
        "User", back_populates="reported_issues", foreign_keys=[reporter_id]
    )
    assignee = relationship(
        "User", back_populates="assigned_issues", foreign_keys=[assignee_id]
    )
    comments = relationship(
        "Comment",
        back_populates="issue",
        cascade="all, delete-orphan",
        order_by="Comment.created_at.asc()",
    )
    activities = relationship(
        "ActivityLog",
        back_populates="issue",
        cascade="all, delete-orphan",
        order_by="ActivityLog.created_at.desc()",
    )
