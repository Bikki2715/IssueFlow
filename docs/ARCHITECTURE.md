# IssueFlow Architecture & Database Design

## High-Level Architecture

- **Client (React + Vite SPA)**: Handles routing (`react-router-dom`), auth session persistence (`AuthContext`), toast feedback (`ToastContext`), Recharts data visualizations, and Axios API calls with automatic Bearer token injection.
- **API Layer (FastAPI)**: Validates all payloads with Pydantic v2, enforces JWT authentication and role-based permissions via FastAPI dependencies, handles errors cleanly, and serves OpenAPI docs at `/docs`.
- **Service Layer**: Encapsulates activity audit logging (`activity_service.py`) and notification creation/due-date evaluation (`notification_service.py`).
- **Persistence Layer (SQLAlchemy 2.x ORM)**: Uses `DeclarativeBase` with parameterized queries for SQL injection protection, foreign key cascades, composite indexes, and PostgreSQL compatibility via `DATABASE_URL`.

## Database Schema (7 Tables)

1. **`users`**: `id`, `full_name`, `email` (unique, indexed), `password_hash`, `role` (indexed), `job_title`, `avatar_color`, `is_active`, `created_at`, `updated_at`
2. **`projects`**: `id`, `key` (unique, indexed), `name` (indexed), `description`, `start_date`, `end_date`, `status` (indexed), `manager_id` (FK), `created_by_id` (FK), `created_at`, `updated_at`
3. **`project_members`**: `id`, `project_id` (FK cascade), `user_id` (FK cascade), `member_role`, `joined_at`, unique(`project_id`, `user_id`)
4. **`issues`**: `id`, `issue_key` (unique, indexed), `title` (indexed), `description`, `issue_type` (indexed), `priority` (indexed), `status` (indexed), `project_id` (FK cascade), `reporter_id` (FK), `assignee_id` (FK set null), `due_date` (indexed), `created_at`, `updated_at`
   - Composite indexes: `(project_id, status)`, `(assignee_id, status)`
5. **`comments`**: `id`, `issue_id` (FK cascade), `author_id` (FK), `content`, `created_at`, `updated_at`
6. **`notifications`**: `id`, `user_id` (FK cascade), `title`, `message`, `notification_type`, `issue_id` (FK set null), `project_id` (FK set null), `is_read` (indexed), `created_at`
7. **`activity_logs`**: `id`, `user_id` (FK set null), `project_id` (FK cascade), `issue_id` (FK cascade), `action` (indexed), `entity_type`, `field_name`, `old_value`, `new_value`, `description`, `created_at` (indexed)

## Security Controls

- Passwords hashed with `bcrypt` (12 salt rounds); plain-text passwords are never stored or returned.
- Stateless JWT tokens signed with `SECRET_KEY` and validated on every protected endpoint.
- Role-based access control enforced on user management, project mutations, and issue deletion.
- Self-registration cannot grant the `Admin` role once an administrator exists.
- CORS explicitly restricted via `CORS_ORIGINS`.
- Unhandled server errors return generic 500 responses without leaking stack traces.
