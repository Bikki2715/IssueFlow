"""Seed initial demonstration data when the database is empty."""

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.activity import ActivityLog
from app.models.comment import Comment
from app.models.issue import Issue
from app.models.notification import Notification
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.utils.enums import (
    IssuePriority,
    IssueStatus,
    IssueType,
    NotificationType,
    ProjectStatus,
    UserRole,
)


def seed_database(db: Session) -> bool:
    """Populate demo users, projects, issues, comments, activities, and alerts."""
    existing_users = db.scalar(select(func.count(User.id))) or 0
    if existing_users > 0:
        return False

    today = date.today()
    demo_password_hash = hash_password("Password123!")

    admin = User(
        full_name="Aarav Mehta",
        email="admin@issueflow.io",
        password_hash=demo_password_hash,
        role=UserRole.ADMIN.value,
        job_title="Engineering Director",
        avatar_color="#4f46e5",
    )
    pm = User(
        full_name="Priya Sharma",
        email="pm@issueflow.io",
        password_hash=demo_password_hash,
        role=UserRole.PROJECT_MANAGER.value,
        job_title="Senior Product Manager",
        avatar_color="#0891b2",
    )
    dev1 = User(
        full_name="Rohan Kapoor",
        email="dev@issueflow.io",
        password_hash=demo_password_hash,
        role=UserRole.DEVELOPER.value,
        job_title="Full-Stack Engineer",
        avatar_color="#059669",
    )
    dev2 = User(
        full_name="Maya Nair",
        email="maya@issueflow.io",
        password_hash=demo_password_hash,
        role=UserRole.DEVELOPER.value,
        job_title="Backend Engineer",
        avatar_color="#7c3aed",
    )
    tester = User(
        full_name="Vikram Rao",
        email="tester@issueflow.io",
        password_hash=demo_password_hash,
        role=UserRole.TESTER.value,
        job_title="QA Automation Lead",
        avatar_color="#d97706",
    )

    db.add_all([admin, pm, dev1, dev2, tester])
    db.flush()

    proj_web = Project(
        key="IFW",
        name="IssueFlow Web Platform",
        description="Core web application delivering project boards, issue lifecycle tracking, and analytics dashboards.",
        start_date=today - timedelta(days=45),
        end_date=today + timedelta(days=45),
        status=ProjectStatus.ACTIVE.value,
        manager_id=pm.id,
        created_by_id=admin.id,
    )
    proj_api = Project(
        key="API",
        name="Core REST API & Auth",
        description="FastAPI service layer, JWT authentication, RBAC policies, and database migration readiness.",
        start_date=today - timedelta(days=60),
        end_date=today + timedelta(days=20),
        status=ProjectStatus.ACTIVE.value,
        manager_id=pm.id,
        created_by_id=admin.id,
    )
    proj_mob = Project(
        key="MOB",
        name="Mobile Companion App",
        description="Responsive mobile experience for quick bug capture, triage notifications, and status updates.",
        start_date=today - timedelta(days=15),
        end_date=today + timedelta(days=75),
        status=ProjectStatus.PLANNING.value,
        manager_id=pm.id,
        created_by_id=pm.id,
    )
    db.add_all([proj_web, proj_api, proj_mob])
    db.flush()

    for proj, users in [
        (proj_web, [admin, pm, dev1, dev2, tester]),
        (proj_api, [admin, pm, dev2, tester]),
        (proj_mob, [pm, dev1, tester]),
    ]:
        for u in users:
            db.add(
                ProjectMember(
                    project_id=proj.id,
                    user_id=u.id,
                    member_role="Manager" if u.id == proj.manager_id else "Member",
                )
            )

    issues_data = [
        (
            proj_web,
            "IFW-1",
            "Implement responsive sidebar collapse on tablet viewports",
            "Ensure sidebar gracefully transitions into a slide-over drawer below 1024px without overflowing main content.",
            IssueType.IMPROVEMENT,
            IssuePriority.HIGH,
            IssueStatus.RESOLVED,
            pm,
            dev1,
            today - timedelta(days=5),
        ),
        (
            proj_web,
            "IFW-2",
            "Dashboard priority distribution chart tooltip clipping",
            "On narrow screens, the Recharts tooltip overlaps the legend when hovering the Critical slice.",
            IssueType.BUG,
            IssuePriority.MEDIUM,
            IssueStatus.IN_PROGRESS,
            tester,
            dev1,
            today - timedelta(days=2),
        ),
        (
            proj_web,
            "IFW-3",
            "Add bulk status filter chips to Issues list page",
            "Allow quick toggling between Open, In Progress, In Review, and Overdue filters directly above the table.",
            IssueType.FEATURE,
            IssuePriority.MEDIUM,
            IssueStatus.OPEN,
            pm,
            dev1,
            today + timedelta(days=6),
        ),
        (
            proj_web,
            "IFW-4",
            "Build keyboard shortcut modal for quick issue creation",
            "Support pressing 'C' to open the new issue workflow when not focused inside an input field.",
            IssueType.FEATURE,
            IssuePriority.LOW,
            IssueStatus.OPEN,
            admin,
            dev2,
            today + timedelta(days=14),
        ),
        (
            proj_web,
            "IFW-5",
            "Fix pagination reset when changing search query",
            "When users search from page 3 and only 1 page of results matches, reset pagination automatically to page 1.",
            IssueType.BUG,
            IssuePriority.HIGH,
            IssueStatus.CLOSED,
            tester,
            dev1,
            today - timedelta(days=10),
        ),
        (
            proj_api,
            "API-1",
            "Enforce role-based permissions on project deletion endpoint",
            "Verify that Developer and Tester roles receive HTTP 403 when attempting to delete or archive projects.",
            IssueType.TASK,
            IssuePriority.CRITICAL,
            IssueStatus.CLOSED,
            admin,
            dev2,
            today - timedelta(days=8),
        ),
        (
            proj_api,
            "API-2",
            "Add PostgreSQL connection string compatibility check",
            "Document and validate SQLAlchemy engine options for switching cleanly from SQLite to PostgreSQL.",
            IssueType.IMPROVEMENT,
            IssuePriority.HIGH,
            IssueStatus.IN_REVIEW,
            admin,
            dev2,
            today + timedelta(days=1),
        ),
        (
            proj_api,
            "API-3",
            "Intermittent 401 when token expires mid-session",
            "Return consistent WWW-Authenticate headers and verify frontend redirects smoothly to login with a toast.",
            IssueType.BUG,
            IssuePriority.CRITICAL,
            IssueStatus.IN_PROGRESS,
            tester,
            dev2,
            today - timedelta(days=1),
        ),
        (
            proj_api,
            "API-4",
            "Automate pytest regression suite for issue assignment",
            "Cover PATCH /api/issues/{id}/assign, activity log generation, and notification delivery.",
            IssueType.TASK,
            IssuePriority.MEDIUM,
            IssueStatus.RESOLVED,
            pm,
            tester,
            today - timedelta(days=3),
        ),
        (
            proj_mob,
            "MOB-1",
            "Design mobile push notification payload schema",
            "Define JSON schema for assignment, status update, and overdue deadline push notifications.",
            IssueType.TASK,
            IssuePriority.MEDIUM,
            IssueStatus.OPEN,
            pm,
            dev1,
            today + timedelta(days=10),
        ),
        (
            proj_mob,
            "MOB-2",
            "Prototype offline bug draft queue",
            "Investigate IndexedDB storage for saving bug reports while offline and syncing when connectivity resumes.",
            IssueType.FEATURE,
            IssuePriority.LOW,
            IssueStatus.OPEN,
            pm,
            dev2,
            today + timedelta(days=21),
        ),
        (
            proj_mob,
            "MOB-3",
            "Audit color contrast ratios for dark status badges",
            "Ensure all status and priority badges meet WCAG AA contrast standards on mobile OLED displays.",
            IssueType.IMPROVEMENT,
            IssuePriority.HIGH,
            IssueStatus.IN_PROGRESS,
            tester,
            tester,
            today + timedelta(days=2),
        ),
    ]

    created_issues: list[Issue] = []
    for (
        proj,
        key,
        title,
        desc,
        itype,
        prio,
        st,
        rep,
        asg,
        due,
    ) in issues_data:
        issue = Issue(
            issue_key=key,
            title=title,
            description=desc,
            issue_type=itype.value,
            priority=prio.value,
            status=st.value,
            project_id=proj.id,
            reporter_id=rep.id,
            assignee_id=asg.id,
            due_date=due,
        )
        db.add(issue)
        created_issues.append(issue)
    db.flush()

    db.add_all(
        [
            Comment(
                issue_id=created_issues[1].id,
                author_id=tester.id,
                content="Reproduced on 768px width in Chrome DevTools. Tooltip overflows the right card border.",
            ),
            Comment(
                issue_id=created_issues[1].id,
                author_id=dev1.id,
                content="Working on wrapping the tooltip container with a dynamic offset and responsive container height.",
            ),
            Comment(
                issue_id=created_issues[6].id,
                author_id=dev2.id,
                content="Added pool_pre_ping=True and isolated SQLite check_same_thread pragma. Ready for review.",
            ),
            Comment(
                issue_id=created_issues[7].id,
                author_id=admin.id,
                content="Please prioritize this before Friday's release demo.",
            ),
        ]
    )

    activities = [
        ActivityLog(
            user_id=admin.id,
            project_id=proj_web.id,
            action="project_created",
            entity_type="project",
            description="Created project IFW - IssueFlow Web Platform",
        ),
        ActivityLog(
            user_id=admin.id,
            project_id=proj_api.id,
            action="project_created",
            entity_type="project",
            description="Created project API - Core REST API & Auth",
        ),
        ActivityLog(
            user_id=pm.id,
            project_id=proj_mob.id,
            action="project_created",
            entity_type="project",
            description="Created project MOB - Mobile Companion App",
        ),
        ActivityLog(
            user_id=dev1.id,
            project_id=proj_web.id,
            issue_id=created_issues[0].id,
            action="status_changed",
            entity_type="issue",
            field_name="status",
            old_value="In Review",
            new_value="Resolved",
            description="Changed status of IFW-1 from In Review to Resolved",
        ),
        ActivityLog(
            user_id=dev2.id,
            project_id=proj_api.id,
            issue_id=created_issues[5].id,
            action="status_changed",
            entity_type="issue",
            field_name="status",
            old_value="Resolved",
            new_value="Closed",
            description="Changed status of API-1 from Resolved to Closed",
        ),
        ActivityLog(
            user_id=tester.id,
            project_id=proj_api.id,
            issue_id=created_issues[7].id,
            action="issue_created",
            entity_type="issue",
            description="Created API-3: Intermittent 401 when token expires mid-session",
        ),
        ActivityLog(
            user_id=dev2.id,
            project_id=proj_api.id,
            issue_id=created_issues[6].id,
            action="status_changed",
            entity_type="issue",
            field_name="status",
            old_value="In Progress",
            new_value="In Review",
            description="Changed status of API-2 from In Progress to In Review",
        ),
    ]
    db.add_all(activities)

    notifications = [
        Notification(
            user_id=admin.id,
            title="Critical issue reported: API-3",
            message="Vikram Rao reported 'Intermittent 401 when token expires mid-session'.",
            notification_type=NotificationType.OVERDUE.value,
            issue_id=created_issues[7].id,
            project_id=proj_api.id,
        ),
        Notification(
            user_id=dev1.id,
            title="Assigned: IFW-2",
            message="Vikram Rao assigned you 'Dashboard priority distribution chart tooltip clipping'.",
            notification_type=NotificationType.ASSIGNMENT.value,
            issue_id=created_issues[1].id,
            project_id=proj_web.id,
        ),
        Notification(
            user_id=dev2.id,
            title="New comment on API-3",
            message="Aarav Mehta: Please prioritize this before Friday's release demo.",
            notification_type=NotificationType.COMMENT.value,
            issue_id=created_issues[7].id,
            project_id=proj_api.id,
        ),
        Notification(
            user_id=pm.id,
            title="Review requested: API-2",
            message="Maya Nair moved 'Add PostgreSQL connection string compatibility check' to In Review.",
            notification_type=NotificationType.STATUS.value,
            issue_id=created_issues[6].id,
            project_id=proj_api.id,
        ),
    ]
    db.add_all(notifications)
    db.commit()
    return True
