# RevoTask

RevoTask is a Kanban-style team task manager. Teams organize work in boards and columns, assign cards with priorities and due dates, discuss them in comments, and push finished work through a two-step Quality Review before it counts as done.

| | URL |
|---|---|
| Live frontend (Vercel) | https://module-4-heraklosvisha13.vercel.app |
| Live backend API (Render) | https://revotask-api.onrender.com |
| Health check | https://revotask-api.onrender.com/api/health |

The backend runs on Render's free tier and sleeps when idle. The first request after a pause can take a minute.

## Screenshots

Captured from the live deployment with seeded demo data.

![Dashboard](docs/screenshots/01-dashboard.png)
*Dashboard: workspace overview and the projects the user belongs to.*

![Kanban board](docs/screenshots/02-kanban-board.png)
*Kanban View: colored columns, priority badges, the Overdue indicator, and the In Review status badge.*

![List view](docs/screenshots/03-list-view.png)
*List View: the same cards grouped by column in a table.*

![Card detail with Quality Review](docs/screenshots/04-card-detail-review.png)
*Card detail modal for an In Review card, with the Quality Review panel (Request Changes / Approve & Mark Done), comments, and the activity log.*

![Mobile layout](docs/screenshots/05-mobile-responsive.png)
*Responsive board layout at 390x844 (iPhone 14 Pro).*

## Architecture and key features

### Tech stack

| Layer | Technology |
|---|---|
| Backend | Python, Flask 3, Flask-SQLAlchemy / SQLAlchemy 2, Flask-Migrate (Alembic), Flask-JWT-Extended, Marshmallow, Flask-CORS, Gunicorn |
| Database | PostgreSQL (UUID string keys, soft delete, audit timestamps) |
| Frontend | Next.js (App Router), React, TypeScript, Tailwind CSS, lucide-react, react-hot-toast |
| Testing | Pytest (backend), Vitest + Testing Library (frontend), Playwright (E2E) |
| Hosting | Vercel (frontend), Render (backend) |

The backend is split into feature blueprints (`auth`, `users`, `boards`, `columns`, `cards`, `comments`, `notifications`, `analytics`). Each has `routes.py` (HTTP), `service.py` (business rules and queries), and `schema.py` (Marshmallow). Responses use one envelope: `{"data": ...}` on success and `{"error": "<message>"}` on failure.

### Per-board roles (RBAC)

Roles are stored per board in `board_members`, so one user can be admin on one board and member on another. The board creator is an `admin`.

| Action | Admin | Member |
|---|:---:|:---:|
| View board, cards, comments | Yes | Yes |
| Create cards | Yes | Yes |
| Edit card details, delete cards | Yes | No |
| Move a card | Any card | Only cards assigned to them |
| Move a card to Done | Yes (after approval flow) | Only once approved by an admin |
| Submit a card for review | Yes | Only if assigned to them |
| Approve / request changes | Yes | No |
| Create, rename, reorder, delete columns | Yes | No |
| Rename or delete board, manage members | Yes | No |
| View board analytics | Yes | No |
| Edit or delete a comment | Author only | Author only |

Non-members get `403`, unauthenticated requests get `401`, and missing resources get `404`. A card cannot be moved to another board.

### Per-user column ordering

Columns and cards use a `FLOAT` `order` (first item `1000.0`, appended items add `1000.0`, inserts use the midpoint, and a transactional rebalance runs when the gap drops below `1e-6`). Each user can also arrange columns independently: `user_column_orders` stores a per-user, per-column `order`, while `columns.order` remains the board default.

### Priority, due dates, and overdue tracking

Cards have a `priority` (`urgent`, `high`, `medium`, `low`) and an optional `due_date`. The API returns `is_overdue`, which is true when the card is past due, not approved, and not in a column named "Done". The UI shows an Overdue badge on the card and in the list view.

### Card activity audit log

`card_activities` is an append-only trail of card events (created, updated, moved, submitted for review, approved, changes requested). It is exposed at `GET /api/cards/<id>/activities` and shown in the card detail modal.

### Quality Review workflow

1. The assignee (or an admin) clicks **Submit for Review** with an optional note. The card becomes `in_review` and board admins are notified.
2. An admin opens the card and chooses one of two outcomes in the Quality Review panel:
   - **Approve & Mark Done** sets `approved`, moves the card to the Done column, and records `completed_at`.
   - **Request Changes** requires feedback, sets `changes_requested`, and moves the card back to In Progress (or To Do).
3. The assignee is notified of the decision. A changes-requested card can be submitted again.

Other features: comments, in-app notifications (polled every 30 seconds), board analytics, My Tasks, debounced card search (300 ms), and optimistic native HTML5 drag and drop with rollback.

## Local development

Prerequisites: Python 3.11+, Node.js 20+, PostgreSQL.

### Backend

```bash
cd revotask/backend
createdb revotask_db                  # or create the database with your own tooling
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env                  # then edit the values below
flask db upgrade
flask run --port 5001
```

`.env` values:

| Variable | Example |
|---|---|
| `FLASK_APP` | `run.py` |
| `DATABASE_URL` | `postgresql://user:password@localhost:5432/revotask_db` (`postgres://` is normalized) |
| `JWT_SECRET_KEY` | a long random string |
| `JWT_ACCESS_TOKEN_EXPIRES` | `3600` (seconds) |
| `CORS_ORIGINS` | `http://localhost:3000` (comma-separated, no trailing slash) |

The API is then at `http://localhost:5001/api`.

### Frontend

```bash
cd revotask/frontend
npm install
cp .env.example .env.local
npm run dev
```

`.env.local`:

```
API_BASE_URL=http://localhost:5001/api
NEXT_PUBLIC_API_BASE_URL=http://localhost:5001/api
```

Open http://localhost:3000.

## API reference

All routes are under `/api` and, except register, login, and health, require `Authorization: Bearer <token>`.

| Group | Method | Route | Purpose |
|---|---|---|---|
| Health | GET | `/api/health` | Service status |
| Auth | POST | `/api/auth/register` | Create account (`name`, `email`, `password` min 8) |
| Auth | POST | `/api/auth/login` | Log in, returns access token |
| Users | GET, PATCH | `/api/users/me` | Read or update own profile |
| Boards | POST | `/api/boards` | Create board (creator becomes admin) |
| Boards | GET | `/api/boards` | List boards of the current user |
| Boards | GET | `/api/boards/<board_id>` | Board with columns and cards |
| Boards | PATCH | `/api/boards/<board_id>` | Rename board (admin) |
| Boards | DELETE | `/api/boards/<board_id>` | Soft-delete board (admin) |
| Members | GET | `/api/boards/<board_id>/members` | List members |
| Members | POST | `/api/boards/<board_id>/members` | Invite by `email` and `role` (admin) |
| Members | PATCH | `/api/boards/<board_id>/members/<user_id>` | Change role (admin) |
| Members | DELETE | `/api/boards/<board_id>/members/<user_id>` | Remove member (admin) |
| Columns | POST | `/api/boards/<board_id>/columns` | Create column (admin) |
| Columns | PATCH | `/api/boards/<board_id>/columns/reorder` | Reorder with `column_id`, `order` |
| Columns | PATCH | `/api/columns/<column_id>` | Rename column (admin) |
| Columns | DELETE | `/api/columns/<column_id>` | Delete column (admin) |
| Cards | POST | `/api/columns/<column_id>/cards` | Create card (`title`, `description`, `assignee_id`, `due_date`, `priority`) |
| Cards | GET | `/api/boards/<board_id>/cards?q=` | Search by title or description |
| Cards | GET | `/api/cards?assignee=me` | My Tasks |
| Cards | GET | `/api/cards/<card_id>` | Card detail with comments and activity |
| Cards | PATCH | `/api/cards/<card_id>` | Update card (admin) |
| Cards | PATCH | `/api/cards/<card_id>/position` | Move or reorder (`column_id`, `order`) |
| Cards | DELETE | `/api/cards/<card_id>` | Delete card (admin) |
| Cards | GET | `/api/cards/<card_id>/activities` | Activity audit log |
| Review | POST | `/api/cards/<card_id>/submit-review` | Submit for review (`note`) |
| Review | POST | `/api/cards/<card_id>/review` | Admin decision: `decision` = `approve` or `reject`, plus `feedback` |
| Comments | GET | `/api/cards/<card_id>/comments` | List comments |
| Comments | POST | `/api/cards/<card_id>/comments` | Add comment (`body`) |
| Comments | PATCH | `/api/comments/<comment_id>` | Edit own comment |
| Comments | DELETE | `/api/comments/<comment_id>` | Delete own comment |
| Notifications | GET | `/api/notifications` | List notifications |
| Notifications | PATCH | `/api/notifications/read-all` | Mark all read |
| Notifications | PATCH | `/api/notifications/<notification_id>/read` | Mark one read |
| Analytics | GET | `/api/boards/<board_id>/analytics` | Cards per column, weekly completions, member activity (admin) |

## Testing and verification

```bash
# Backend (from revotask/backend, venv active, test database configured)
pytest -v

# Frontend unit tests (from revotask/frontend)
npm test

# Playwright E2E against the live deployment (from revotask/frontend)
npx playwright install chromium
BASE_URL=https://module-4-heraklosvisha13.vercel.app \
API_BASE_URL=https://revotask-api.onrender.com \
npx playwright test
```

When `BASE_URL` is set, Playwright skips starting local servers. Without it, tests start the local Flask and Next.js servers. Timeouts are 60 s per test and 15 s per assertion to cover Render cold starts. Tests use explicit waits and never `waitForTimeout`.

The committed HTML report is at `revotask/frontend/playwright-report/index.html`. Regenerate it with `npx playwright test`, and view it with `npx playwright show-report`.

## Project layout

```
revotask/
  backend/      Flask API, models, migrations, pytest suite
  frontend/     Next.js app, components, hooks, unit and E2E tests
  specs/        requirements, design, tasks, project brief, changelog
  guidelines/   backend and database engineering guidelines
  documentation/ AI-assisted development experiment notes
docs/screenshots/   README images
```
