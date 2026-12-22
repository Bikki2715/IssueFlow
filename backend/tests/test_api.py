"""Comprehensive REST API tests for IssueFlow backend."""

from datetime import date, timedelta

from tests.conftest import auth_headers, register_user


def test_health_and_home(client):
    home = client.get("/")
    assert home.status_code == 200
    assert "IssueFlow" in home.json()["message"]

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"


def test_auth_registration_login_and_me(client):
    # First registered user becomes Admin by default
    res_admin = register_user(
        client,
        full_name="Admin User",
        email="admin@example.com",
        job_title="Engineering Lead",
    )
    assert res_admin.status_code == 201
    admin_data = res_admin.json()
    assert admin_data["user"]["role"] == "Admin"
    assert "password_hash" not in admin_data["user"]
    admin_token = admin_data["access_token"]

    # Duplicate email returns 409
    dup = register_user(
        client, full_name="Duplicate", email="ADMIN@example.com"
    )
    assert dup.status_code == 409

    # Subsequent user cannot self-register as Admin
    bad_admin = register_user(
        client, full_name="Sneaky", email="sneaky@example.com", role="Admin"
    )
    assert bad_admin.status_code == 403

    # Developer self-registration succeeds
    res_dev = register_user(
        client, full_name="Dev One", email="dev@example.com", role="Developer"
    )
    assert res_dev.status_code == 201
    assert res_dev.json()["user"]["role"] == "Developer"

    # Unauthenticated /me returns 401
    assert client.get("/api/auth/me").status_code == 401

    # Authenticated /me returns profile
    me = client.get("/api/auth/me", headers=auth_headers(admin_token))
    assert me.status_code == 200
    assert me.json()["email"] == "admin@example.com"

    # Invalid login returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "wrongpassword"},
    )
    assert bad_login.status_code == 401

    # Valid login returns token
    good_login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "Password123!"},
    )
    assert good_login.status_code == 200
    assert good_login.json()["access_token"]

    # Change password works
    pwd_res = client.put(
        "/api/auth/password",
        json={"current_password": "Password123!", "new_password": "NewPassword456!"},
        headers=auth_headers(admin_token),
    )
    assert pwd_res.status_code == 200
    new_login = client.post(
        "/api/auth/login",
        json={"email": "admin@example.com", "password": "NewPassword456!"},
    )
    assert new_login.status_code == 200


def test_project_crud_and_role_permissions(client):
    admin_token = register_user(
        client, full_name="Admin", email="admin@example.com"
    ).json()["access_token"]
    pm = register_user(
        client, full_name="PM User", email="pm@example.com", role="Project Manager"
    ).json()
    pm_token = pm["access_token"]
    pm_id = pm["user"]["id"]
    dev = register_user(
        client, full_name="Dev User", email="dev@example.com", role="Developer"
    ).json()
    dev_token = dev["access_token"]
    dev_id = dev["user"]["id"]

    # Developer cannot create project
    forbidden = client.post(
        "/api/projects",
        json={"key": "DEV", "name": "Unauthorized Project"},
        headers=auth_headers(dev_token),
    )
    assert forbidden.status_code == 403

    # PM creates project
    create_res = client.post(
        "/api/projects",
        json={
            "key": "ifw",
            "name": "IssueFlow Core",
            "description": "Main tracker app",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() + timedelta(days=30)).isoformat(),
            "status": "Active",
            "manager_id": pm_id,
            "member_ids": [dev_id],
        },
        headers=auth_headers(pm_token),
    )
    assert create_res.status_code == 201
    project = create_res.json()
    assert project["key"] == "IFW"
    project_id = project["id"]
    member_ids = {m["user_id"] for m in project["members"]}
    assert {pm_id, dev_id}.issubset(member_ids)

    # Duplicate key rejected
    dup_key = client.post(
        "/api/projects",
        json={"key": "IFW", "name": "Duplicate"},
        headers=auth_headers(admin_token),
    )
    assert dup_key.status_code == 409

    # Invalid date range rejected
    bad_dates = client.post(
        "/api/projects",
        json={
            "key": "BAD",
            "name": "Invalid Dates",
            "start_date": (date.today() + timedelta(days=10)).isoformat(),
            "end_date": date.today().isoformat(),
        },
        headers=auth_headers(admin_token),
    )
    assert bad_dates.status_code == 422

    # Developer cannot update or delete project
    assert (
        client.put(
            f"/api/projects/{project_id}",
            json={"name": "Hacked"},
            headers=auth_headers(dev_token),
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/projects/{project_id}",
            headers=auth_headers(dev_token),
        ).status_code
        == 403
    )

    # PM updates project
    update_res = client.put(
        f"/api/projects/{project_id}",
        json={"name": "IssueFlow Core v2", "status": "On Hold"},
        headers=auth_headers(pm_token),
    )
    assert update_res.status_code == 200
    assert update_res.json()["name"] == "IssueFlow Core v2"
    assert update_res.json()["status"] == "On Hold"

    # Admin deletes project
    del_res = client.delete(
        f"/api/projects/{project_id}", headers=auth_headers(admin_token)
    )
    assert del_res.status_code == 200
    assert (
        client.get(
            f"/api/projects/{project_id}", headers=auth_headers(admin_token)
        ).status_code
        == 404
    )


def test_issues_lifecycle_comments_notifications_and_dashboard(client):
    admin = register_user(
        client, full_name="Admin", email="admin@example.com"
    ).json()
    admin_token = admin["access_token"]
    dev = register_user(
        client, full_name="Dev", email="dev@example.com", role="Developer"
    ).json()
    dev_token = dev["access_token"]
    dev_id = dev["user"]["id"]
    tester = register_user(
        client, full_name="Tester", email="tester@example.com", role="Tester"
    ).json()
    tester_token = tester["access_token"]

    project = client.post(
        "/api/projects",
        json={"key": "WEB", "name": "Web App", "member_ids": [dev_id]},
        headers=auth_headers(admin_token),
    ).json()
    project_id = project["id"]

    # Create overdue bug assigned to dev
    issue1 = client.post(
        "/api/issues",
        json={
            "title": "Fix login validation error",
            "description": "Empty email crashes client handler",
            "project_id": project_id,
            "issue_type": "Bug",
            "priority": "Critical",
            "status": "Open",
            "assignee_id": dev_id,
            "due_date": (date.today() - timedelta(days=2)).isoformat(),
        },
        headers=auth_headers(tester_token),
    )
    assert issue1.status_code == 201
    i1 = issue1.json()
    assert i1["issue_key"] == "WEB-1"
    assert i1["is_overdue"] is True

    # Create second feature issue
    issue2 = client.post(
        "/api/issues",
        json={
            "title": "Add dark theme preference",
            "project_id": project_id,
            "issue_type": "Feature",
            "priority": "Low",
            "status": "Resolved",
        },
        headers=auth_headers(admin_token),
    )
    assert issue2.status_code == 201
    assert issue2.json()["issue_key"] == "WEB-2"

    # Dev received assignment notification
    dev_notifs = client.get("/api/notifications", headers=auth_headers(dev_token))
    assert dev_notifs.status_code == 200
    assert dev_notifs.json()["unread_count"] >= 1
    first_notif_id = dev_notifs.json()["items"][0]["id"]

    # Mark notification read
    mark_res = client.patch(
        f"/api/notifications/{first_notif_id}/read",
        headers=auth_headers(dev_token),
    )
    assert mark_res.status_code == 200
    assert mark_res.json()["is_read"] is True

    # Search and filtering
    filtered = client.get(
        "/api/issues",
        params={"search": "login", "priority": "Critical", "issue_type": "Bug"},
        headers=auth_headers(dev_token),
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["issue_key"] == "WEB-1"

    # Status patch
    status_res = client.patch(
        f"/api/issues/{i1['id']}/status",
        json={"status": "In Progress"},
        headers=auth_headers(dev_token),
    )
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "In Progress"
    assert any(
        a["action"] == "status_changed" for a in status_res.json()["activities"]
    )

    # Assign patch
    assign_res = client.patch(
        f"/api/issues/{issue2.json()['id']}/assign",
        json={"assignee_id": dev_id},
        headers=auth_headers(admin_token),
    )
    assert assign_res.status_code == 200
    assert assign_res.json()["assignee_id"] == dev_id

    # Comment creation and retrieval
    comment_res = client.post(
        f"/api/issues/{i1['id']}/comments",
        json={"content": "Reproduced on Windows Chrome."},
        headers=auth_headers(admin_token),
    )
    assert comment_res.status_code == 201
    comments = client.get(
        f"/api/issues/{i1['id']}/comments", headers=auth_headers(dev_token)
    )
    assert comments.status_code == 200
    assert len(comments.json()) == 1
    assert comments.json()[0]["content"] == "Reproduced on Windows Chrome."

    # Dev (neither reporter, PM, nor Admin) cannot delete issue1
    assert (
        client.delete(
            f"/api/issues/{i1['id']}", headers=auth_headers(dev_token)
        ).status_code
        == 403
    )

    # Dashboard stats reflect exact database counts
    stats = client.get("/api/dashboard/stats", headers=auth_headers(admin_token))
    assert stats.status_code == 200
    s = stats.json()
    assert s["total_projects"] == 1
    assert s["total_issues"] == 2
    assert s["in_progress_issues"] == 1
    assert s["resolved_issues"] == 1
    assert s["overdue_issues"] == 1

    activity = client.get(
        "/api/dashboard/activity", headers=auth_headers(admin_token)
    )
    assert activity.status_code == 200
    assert len(activity.json()) >= 4


def test_user_management_restrictions(client):
    admin_token = register_user(
        client, full_name="Admin", email="admin@example.com"
    ).json()["access_token"]
    dev = register_user(
        client, full_name="Dev", email="dev@example.com", role="Developer"
    ).json()
    dev_token = dev["access_token"]
    dev_id = dev["user"]["id"]

    # Dev cannot elevate own role
    assert (
        client.put(
            f"/api/users/{dev_id}",
            json={"role": "Admin"},
            headers=auth_headers(dev_token),
        ).status_code
        == 403
    )

    # Dev cannot delete users
    assert (
        client.delete(
            f"/api/users/{dev_id}", headers=auth_headers(dev_token)
        ).status_code
        == 403
    )

    # Dev can update own profile name
    self_upd = client.put(
        f"/api/users/{dev_id}",
        json={"full_name": "Dev Updated", "job_title": "Senior Engineer"},
        headers=auth_headers(dev_token),
    )
    assert self_upd.status_code == 200
    assert self_upd.json()["full_name"] == "Dev Updated"

    # Admin promotes dev to Tester
    promote = client.put(
        f"/api/users/{dev_id}",
        json={"role": "Tester"},
        headers=auth_headers(admin_token),
    )
    assert promote.status_code == 200
    assert promote.json()["role"] == "Tester"

    # Admin deletes dev cleanly
    delete_res = client.delete(
        f"/api/users/{dev_id}", headers=auth_headers(admin_token)
    )
    assert delete_res.status_code == 200
    assert delete_res.json()["deleted"] is True
