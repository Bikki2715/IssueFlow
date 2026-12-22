"""Domain enumerations shared across models, schemas, and services."""

from enum import Enum


class UserRole(str, Enum):
    ADMIN = "Admin"
    PROJECT_MANAGER = "Project Manager"
    DEVELOPER = "Developer"
    TESTER = "Tester"


class ProjectStatus(str, Enum):
    PLANNING = "Planning"
    ACTIVE = "Active"
    ON_HOLD = "On Hold"
    COMPLETED = "Completed"
    ARCHIVED = "Archived"


class IssueType(str, Enum):
    BUG = "Bug"
    FEATURE = "Feature"
    TASK = "Task"
    IMPROVEMENT = "Improvement"


class IssuePriority(str, Enum):
    CRITICAL = "Critical"
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class IssueStatus(str, Enum):
    OPEN = "Open"
    IN_PROGRESS = "In Progress"
    IN_REVIEW = "In Review"
    RESOLVED = "Resolved"
    CLOSED = "Closed"


class NotificationType(str, Enum):
    ASSIGNMENT = "assignment"
    STATUS = "status"
    COMMENT = "comment"
    DEADLINE = "deadline"
    OVERDUE = "overdue"
    PROJECT = "project"
    INFO = "info"
