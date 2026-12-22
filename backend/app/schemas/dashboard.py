"""Dashboard Pydantic schemas."""

from pydantic import BaseModel


class DistributionItem(BaseModel):
    name: str
    value: int


class ProjectProgressItem(BaseModel):
    project_id: int
    project_key: str
    project_name: str
    status: str
    total_issues: int
    open_issues: int
    in_progress_issues: int
    resolved_issues: int
    closed_issues: int
    completion_rate: float


class DashboardStatsResponse(BaseModel):
    total_projects: int
    active_projects: int
    total_issues: int
    open_issues: int
    in_progress_issues: int
    in_review_issues: int
    resolved_issues: int
    closed_issues: int
    overdue_issues: int
    my_assigned_issues: int
    priority_distribution: list[DistributionItem]
    status_distribution: list[DistributionItem]
    type_distribution: list[DistributionItem]
    project_progress: list[ProjectProgressItem]
