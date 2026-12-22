# IssueFlow API Reference

Base URL: `http://127.0.0.1:8000`

Protected routes require the `Authorization: Bearer <access_token>` header.

## Health

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | No | Welcome payload and Swagger link |
| `GET` | `/api/health` | No | Service health check |

## Authentication

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | No | Register a new user and return JWT |
| `POST` | `/api/auth/login` | No | Authenticate with email/password and return JWT |
| `GET` | `/api/auth/me` | Yes | Return current authenticated user profile |
| `PUT` | `/api/auth/password` | Yes | Change current user password |

## Users

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | Yes | List users (`search`, `role`, `include_inactive` for Admin) |
| `GET` | `/api/users/{id}` | Yes | Retrieve a single user profile |
| `PUT` | `/api/users/{id}` | Self or Admin | Update profile; only Admin can change `role` or `is_active` |
| `DELETE` | `/api/users/{id}` | Admin | Delete user (or deactivate if linked history exists) |

## Projects

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/projects` | Admin, PM | Create a project with optional `member_ids` |
| `GET` | `/api/projects` | Yes | List projects with computed stats (`status`, `search`) |
| `GET` | `/api/projects/{id}` | Yes | Retrieve project details, members, and stats |
| `PUT` | `/api/projects/{id}` | Admin, Project PM | Update project details and membership |
| `POST` | `/api/projects/{id}/members` | Admin, Project PM | Add a member to the project |
| `DELETE` | `/api/projects/{id}/members/{user_id}` | Admin, Project PM | Remove a member from the project |
| `DELETE` | `/api/projects/{id}` | Admin, Project PM | Delete project and cascade its issues |

## Issues

| Method | Endpoint | Auth / Role | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/issues` | Yes | Create an issue (generates key like `IFW-1`) |
| `GET` | `/api/issues` | Yes | Paginated list with search, filters, sorting, `overdue_only` |
| `GET` | `/api/issues/{id}` | Yes | Issue detail including `activities` and `comments_count` |
| `PUT` | `/api/issues/{id}` | Yes | Update issue fields with field-level activity logging |
| `PATCH` | `/api/issues/{id}/status` | Yes | Transition issue status and notify stakeholders |
| `PATCH` | `/api/issues/{id}/assign` | Yes | Reassign issue and notify new assignee |
| `DELETE` | `/api/issues/{id}` | Admin, Project PM, Reporter | Delete an issue |

### Query Parameters for `GET /api/issues`

- `search`: substring match on title or `issue_key`
- `project_id`, `assignee_id`, `reporter_id`
- `status`: `Open`, `In Progress`, `In Review`, `Resolved`, `Closed`
- `priority`: `Critical`, `High`, `Medium`, `Low`
- `issue_type`: `Bug`, `Feature`, `Task`, `Improvement`
- `overdue_only`: boolean (`true` / `false`)
- `sort_by`: `created_at`, `updated_at`, `due_date`, `priority`, `title`, `status`
- `sort_dir`: `asc` or `desc`
- `page` (default `1`), `page_size` (default `12`, max `100`)

## Comments

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/issues/{id}/comments` | Yes | Add a comment and notify reporter/assignee |
| `GET` | `/api/issues/{id}/comments` | Yes | List comments chronologically |

## Notifications

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Yes | List notifications + `unread_count` (triggers due/overdue checks) |
| `PATCH` | `/api/notifications/{id}/read` | Owner | Mark one notification as read |
| `PATCH` | `/api/notifications/read-all` | Yes | Mark all current user notifications as read |

## Dashboard

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/stats` | Yes | KPI totals, distributions, and per-project progress |
| `GET` | `/api/dashboard/activity` | Yes | Recent activity log entries (`limit`, `project_id`) |
