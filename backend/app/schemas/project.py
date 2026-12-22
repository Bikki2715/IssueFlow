"""Project Pydantic schemas."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.user import UserSummary
from app.utils.enums import ProjectStatus


class ProjectMemberInput(BaseModel):
    user_id: int
    member_role: str = Field(default="Member", min_length=2, max_length=40)


class ProjectMemberResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    member_role: str
    joined_at: datetime
    user: UserSummary


class ProjectBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: str = Field(default="", max_length=5000)
    start_date: date | None = None
    end_date: date | None = None
    status: ProjectStatus = ProjectStatus.ACTIVE
    manager_id: int | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date cannot be earlier than start date.")
        return self


class ProjectCreate(ProjectBase):
    key: str = Field(
        ...,
        min_length=2,
        max_length=12,
        pattern=r"^[A-Za-z][A-Za-z0-9]*$",
        description="Short alphanumeric key such as IFW, MOB, or API",
    )
    member_ids: list[int] = Field(default_factory=list)


class ProjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    description: str | None = Field(default=None, max_length=5000)
    start_date: date | None = None
    end_date: date | None = None
    status: ProjectStatus | None = None
    manager_id: int | None = None
    member_ids: list[int] | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date cannot be earlier than start date.")
        return self


class ProjectStats(BaseModel):
    total_issues: int = 0
    open_issues: int = 0
    in_progress_issues: int = 0
    resolved_issues: int = 0
    closed_issues: int = 0
    overdue_issues: int = 0
    completion_rate: float = 0.0


class ProjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    key: str
    name: str
    description: str
    start_date: date | None = None
    end_date: date | None = None
    status: str
    manager_id: int | None = None
    created_by_id: int
    created_at: datetime
    updated_at: datetime
    manager: UserSummary | None = None
    created_by: UserSummary | None = None
    members: list[ProjectMemberResponse] = Field(default_factory=list)
    stats: ProjectStats = Field(default_factory=ProjectStats)
