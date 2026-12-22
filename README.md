# IssueFlow

**IssueFlow** is a full-stack issue tracking and project management application built with **FastAPI**, **SQLAlchemy**, **React**, **Vite**, and **Recharts**.

It demonstrates real-world software engineering practices: relational database design, JWT authentication, role-based access control (RBAC), RESTful API architecture, field-level audit logging, in-app notifications, automated pytest testing, ESLint checks, and a responsive SaaS UI.

---

## Features

- **Authentication & RBAC**
  - User registration, login, logout, profile updates, and password changes
  - `bcrypt` password hashing and signed JWT Bearer tokens (`PyJWT`)
  - Roles: `Admin`, `Project Manager`, `Developer`, `Tester`
  - Self-registration prevents privilege escalation to `Admin` (the first registered user in an empty DB becomes Admin)
- **Interactive Dashboard**
  - KPI cards for Total Projects, Total Issues, Open, In Progress, Resolved, Closed, and Overdue
  - Recharts visualizations: Issue Priority Distribution (Donut), Issue Status Breakdown (Bar), and Stacked Project Progress
  - Recent team activity feed
- **Project Management**
  - Create, view, edit, and delete projects with permission checks
  - Assign project managers, manage team members, set deadlines, track completion rates
- **Issue Management**
  - Full CRUD with unique project-prefixed issue keys (e.g., `IFW-1`, `API-3`)
  - Types: `Bug`, `Feature`, `Task`, `Improvement`
  - Priorities: `Critical`, `High`, `Medium`, `Low`
  - Statuses: `Open`, `In Progress`, `In Review`, `Resolved`, `Closed`
  - Search by title/key, multi-facet filtering, sorting, overdue detection, and pagination
- **Comments, Activity Logs & Notifications**
  - Chronological comment threads with automatic activity tracking
  - In-app notifications for assignments, status updates, comments, approaching deadlines, and overdue issues
- **Admin User Management**
  - Search users (including inactive accounts), change roles, deactivate/reactivate, or safely delete users

---

## Project Structure

```text
IssueFlow/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, lifespan, CORS, exception handlers
│   │   ├── database.py          # SQLAlchemy engine, session factory, Base
│   │   ├── seed.py              # Optional demo data seeder
│   │   ├── core/                # config, security (bcrypt/JWT), auth deps
│   │   ├── models/              # User, Project, ProjectMember, Issue, Comment, Notification, ActivityLog
│   │   ├── schemas/             # Pydantic v2 request/response schemas
│   │   ├── routers/             # auth, users, projects, issues, comments, notifications, dashboard
│   │   ├── services/            # activity_service, notification_service
│   │   └── utils/               # Domain enums
│   ├── tests/
│   │   ├── conftest.py          # Isolated in-memory SQLite fixtures
│   │   └── test_api.py          # End-to-end API & RBAC test suite
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/          # Layout, ProtectedRoute, Badges, Modal, States, ProjectFormModal
│   │   ├── context/             # AuthContext, ToastContext
│   │   ├── pages/               # 12 pages covering auth, dashboard, projects, issues, notifications, profile, admin
│   │   ├── services/            # Axios API client & error formatter
│   │   ├── utils/               # Constants & formatting helpers
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css            # Modern SaaS design system & responsive styles
│   ├── eslint.config.js
│   ├── vite.config.js
│   ├── index.html
│   └── package.json
├── docs/
│   ├── API.md
│   └── ARCHITECTURE.md
├── .env.example
├── .gitignore
└── README.md
```

---

## Demo Accounts

When `SEED_DEMO_DATA=true` and the database is empty, IssueFlow automatically seeds sample projects, issues, comments, activities, and the following accounts (all share password `Password123!`):

| Role | Email | Password |
| :--- | :--- | :--- |
| Admin | `admin@issueflow.io` | `Password123!` |
| Project Manager | `pm@issueflow.io` | `Password123!` |
| Developer | `dev@issueflow.io` | `Password123!` |
| Developer | `maya@issueflow.io` | `Password123!` |
| Tester | `tester@issueflow.io` | `Password123!` |

---

## Quick Start (Windows PowerShell)

### 1. Environment Variables

Copy `.env.example` to `.env` in the project root and update `SECRET_KEY` for non-development deployments:

```powershell
Copy-Item .env.example .env
```

Key variables:
- `SECRET_KEY` — JWT signing secret
- `JWT_ALGORITHM` — defaults to `HS256`
- `ACCESS_TOKEN_EXPIRE_MINUTES` — defaults to `720`
- `DATABASE_URL` — defaults to `sqlite:///./backend/issueflow.db` (switch to `postgresql+psycopg2://...` for PostgreSQL)
- `CORS_ORIGINS` — comma-separated frontend origins
- `SEED_DEMO_DATA` — `true` or `false`

### 2. Run the Backend

```powershell
cd C:\Users\dhana\Documents\IssueFlow\backend
..\venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

Interactive OpenAPI docs:
- Swagger UI: http://127.0.0.1:8000/docs
- ReDoc: http://127.0.0.1:8000/redoc

### 3. Run the Frontend

In a separate terminal:

```powershell
cd C:\Users\dhana\Documents\IssueFlow\frontend
npm.cmd run dev
```

Open http://localhost:5173 in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

> **Note:** On Windows PowerShell with restricted script execution policy, use `npm.cmd` instead of `npm`.

---

## Running Tests & Builds

### Backend Tests (Pytest)

```powershell
cd C:\Users\dhana\Documents\IssueFlow\backend
..\venv\Scripts\pytest.exe -v
```

### Frontend Lint & Production Build

```powershell
cd C:\Users\dhana\Documents\IssueFlow\frontend
npm.cmd run lint
npm.cmd run build
```

---

## Documentation

- [API Endpoint Reference](docs/API.md)
- [Architecture & Database Design](docs/ARCHITECTURE.md)

---

## Migrating to PostgreSQL

1. Install `psycopg2-binary` (or `psycopg[binary]`) in the backend environment.
2. Update `DATABASE_URL` in `.env` to:
   ```env
   DATABASE_URL=postgresql+psycopg2://user:password@localhost:5432/issueflow
   ```
3. All SQLAlchemy ORM models avoid SQLite-specific types, and the `PRAGMA foreign_keys=ON` listener only attaches when the URL starts with `sqlite`.

---

## License

Built for educational and portfolio demonstration purposes.
