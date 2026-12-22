"""Issue Pydantic schemas."""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.user import UserSummary
from app.utils.enums import IssuePriority, IssueStatus, IssueType


class IssueProjectRef(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    key: str
    name: str


class ActivityLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None = None
    project_id: int | None = None
    issue_id: int | None = None
    action: str
    entity_type: str
    field_name: str | None = None
    old_value: str | None = None
    new_value: str | None = None
    description: str
    created_at: datetime
    user: UserSummary | None = None


class IssueCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=220)
    description: str = Field(default="", max_length=10000)
    project_id: int
    issue_type: IssueType = IssueType.TASK
    priority: IssuePriority = IssuePriority.MEDIUM
    status: IssueStatus = IssueStatus.OPEN
    assignee_id: int | None = None
    due_date: date | None = None


class IssueUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=220)
    description: str | None = Field(default=None, max_length=10000)
    issue_type: IssueType | None = None
    priority: IssuePriority | None = None
    status: IssueStatus | None = None
    assignee_id: int | None = None
    due_date: date | None = None
    project_id: int | None = None


class IssueStatusPatch(BaseModel):
    status: IssueStatus


class IssueAssignPatch(BaseModel):
    assignee_id: int | None = None


class IssueResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    issue_key: str
    title: str
    description: str
    issue_type: str
    priority: str
    status: str
    project_id: int
    reporter_id: int
    assignee_id: int | None = None
    due_date: date | None = None
    created_at: datetime
    updated_at: datetime
    is_overdue: bool = False
    comments_count: int = 0
    project: IssueProjectRef | None = None
    reporter: UserSummary | None = None
    assignee: UserSummary | None = None


class IssueDetailResponse(IssueResponse):
    activities: list[ActivityLogResponse] = Field(default_factory=list)


class PaginatedIssuesResponse(BaseModel):
    items: list[IssueResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
