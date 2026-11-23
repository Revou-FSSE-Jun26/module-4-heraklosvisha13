# Specification Refinement Changelog

This document records the iterative review and refinement process applied to `requirements.md`, `design.md`, and `tasks.md`.

---

## Refinement #1: Align move/reorder endpoints with the API contract

**Target Document:** `specs/requirements.md` (REQ-COL-04, REQ-CRD-06, REQ-CRD-07; REQ-CRD-03 AC4 cross-reference)

**Issue Identified:**
- REQ-CRD-06 specified `PATCH /api/cards/<id>/move` with `column_id`, `prev_id`, `next_id`. The contract requires `PATCH /api/cards/<id>/position` with a validated `column_id` (UUID) and `order` (positive float) via `CardPositionSchema`. The server was also specified to compute the midpoint from neighbor IDs, which the contract does not do.
- REQ-COL-04 specified `PATCH /api/columns/<id>/move` with `prev_id`/`next_id`. The contract requires `PATCH /api/boards/<id>/columns/reorder`.
- REQ-CRD-07 referenced the old `/move` route in its Playwright criterion (AC5) and did not say who computes `order` (AC4).

**Targeted Prompt:**
> Critically review `specs/requirements.md` against the exact API contract in the RevoTask assignment brief. REQ-CRD-06 uses `PATCH /api/cards/<id>/move` with `prev_id`/`next_id`, but the brief requires `PATCH /api/cards/<id>/position` with `column_id` (UUID) and `order` (positive float) validated by `CardPositionSchema`. REQ-COL-04 uses `PATCH /api/columns/<id>/move`, but the brief requires `PATCH /api/boards/<id>/columns/reorder`. Update REQ-CRD-06, REQ-CRD-07, and REQ-COL-04 to match the exact routes and payload contracts.

**Before:**
- REQ-CRD-06 AC1: `PATCH /api/cards/<id>/move` with `column_id`, `prev_id`, and `next_id` (neighbors may be null) returns `200` with the updated card.
- REQ-CRD-06 AC2/AC3/AC4/AC6: server computes midpoint from neighbors, rebalances when gap < `1e-6`, returns `400` for neighbors outside the target column.
- REQ-COL-04 AC1: `PATCH /api/columns/<id>/move` with `prev_id` and `next_id` (either may be null) sets `order` to the midpoint of the neighbors' orders.
- REQ-COL-04 AC4/AC5: rebalance when gap < `1e-6`; neighbors on another board return `400`.
- REQ-CRD-07 AC5: A Playwright test waits on the `/api/cards/<id>/move` response.

**After:**
- REQ-CRD-06 AC1: `PATCH /api/cards/<id>/position` with `column_id` (UUID) and `order` (positive float), validated by `CardPositionSchema`, returns `200` with the updated card.
- REQ-CRD-06 AC2: the client computes `order` from neighbors; the server stores the received value.
- REQ-CRD-06 AC4: rebalance triggers when the received `order` equals another active card's `order` in the target column.
- REQ-CRD-06 AC6: invalid `column_id` or `order` returns `400` with `CardPositionSchema` field errors.
- REQ-COL-04 AC1: `PATCH /api/boards/<id>/columns/reorder` with `column_id` (UUID) and `order` (positive float) returns `200` with the updated column.
- REQ-COL-04 AC4/AC5: rebalance on equal `order`; a `column_id` outside the board, or an invalid `order`, returns `400`.
- REQ-CRD-07 AC4: the hook computes `order` and calls `PATCH /api/cards/<id>/position`. AC5: Playwright waits on that response.
- REQ-CRD-03 AC4: cross-reference now names `/position`.

**Open items:**
- `project-brief.md` in this repo does not contain the route or payload text. The routes and card payload come from the assignment brief as quoted in the review request.
- The column reorder payload was not specified. It mirrors the card payload (`column_id`, `order`). Confirm against the brief.
- The equal-`order` rebalance trigger is an assumption, since the server no longer sees neighbors.
- `.kiro/steering/frontend.md` and `guidelines/frontend.md` (lines 100 and 202) still use `/api/cards/${cardId}/move`. Also `design.md` and `tasks.md` were not changed in this refinement.

---
## Refinement #2: Align dashboard route, assigned-tasks endpoint, notification pagination, and analytics endpoint

**Target Document:** `specs/requirements.md` (REQ-AUTH-05, REQ-BRD-10, REQ-TSK-01, REQ-TSK-02, REQ-NTF-01, REQ-ANL-01 to REQ-ANL-06)

**Issue Identified:**
- REQ-AUTH-05 and REQ-BRD-10 used `/boards` as the dashboard route. The brief requires `/`.
- REQ-TSK-01 and REQ-TSK-02 used `GET /api/my-tasks`. The brief requires `GET /api/cards?assignee=me`.
- REQ-NTF-01 did not define pagination for `GET /api/notifications`.
- REQ-ANL-01 to REQ-ANL-04 specified four analytics endpoints. The brief requires one endpoint, `GET /api/boards/<id>/analytics`, returning total cards per column, cards completed this week, and member activity.

**Targeted Prompt:**
> Review `specs/requirements.md` again for route mismatches against the RevoTask brief. The dashboard route must be `/` (not `/boards`) in REQ-AUTH-05 and REQ-BRD-10. The assigned tasks endpoint must be `GET /api/cards?assignee=me` (not `GET /api/my-tasks`) in REQ-TSK-01 and REQ-TSK-02. `GET /api/notifications` in REQ-NTF-01 must explicitly support `page` and `per_page`. Board analytics must be a single endpoint `GET /api/boards/<id>/analytics` returning total cards per column, cards completed this week, and member activity, instead of 4 separate endpoints in REQ-ANL-01 to REQ-ANL-04.

**Before:**
- REQ-AUTH-05 AC1/AC2: protected route list starts with `/boards`; logged-in users visiting `/login` or `/register` redirect to `/boards`.
- REQ-BRD-10 AC1: `/boards` lists the user's boards.
- REQ-TSK-01 AC1 and REQ-TSK-02 AC1: `GET /api/my-tasks`.
- REQ-NTF-01: AC1 to AC4 only. No pagination parameters.
- REQ-ANL-01: `GET /api/boards/<id>/analytics/cards-per-column`.
- REQ-ANL-02: `GET /api/boards/<id>/analytics/completed-this-week`.
- REQ-ANL-03: `GET /api/boards/<id>/analytics/member-activity`.
- REQ-ANL-04: `GET /api/boards/<id>/analytics/progress` (`total_cards`, `completed_cards`, `completion_percentage`).
- REQ-ANL-05 (access control) and REQ-ANL-06 (dashboard UI) referred to "each analytics endpoint" and to progress.

**After:**
- REQ-AUTH-05 AC1/AC2 and REQ-BRD-10 AC1: dashboard route is `/`.
- REQ-TSK-01 AC1 and REQ-TSK-02 AC1: `GET /api/cards?assignee=me`.
- REQ-NTF-01 AC5 to AC7: `page` (default `1`) and `per_page` (default `20`, max `100`) query parameters, pagination metadata (`page`, `per_page`, `total`, `pages`) in the response, `400` for invalid values, empty list beyond the last page.
- REQ-ANL-01: single `GET /api/boards/<id>/analytics` returning `cards_per_column`, `completed_this_week`, and `member_activity`. Per-metric routes return `404`.
- REQ-ANL-02 and REQ-ANL-03: now describe the `completed_this_week` and `member_activity` fields of that response.
- REQ-ANL-04 (progress) removed. Former REQ-ANL-05 and REQ-ANL-06 renumbered to REQ-ANL-04 and REQ-ANL-05, and reworded for the single endpoint. The dashboard no longer shows progress.

**Open items:**
- Pagination defaults (`page=1`, `per_page=20`, max `100`), the metadata field names, and `400` on invalid values are assumptions. Confirm against the brief.
- The `/my-tasks` UI page route (REQ-AUTH-05 AC1, REQ-TSK-03) was left unchanged because the brief items did not cover it.
- `GET /api/cards?assignee=me` has no board scope, so it is assumed to be the caller-scoped listing described in REQ-TSK-01. Also, REQ-TSK-02 counts in the same response are unchanged.
- Progress (REQ-ANL-04 before) was dropped because the brief lists only three analytics values.
- `.kiro/steering` and `guidelines` files, `design.md`, and `tasks.md` were not changed.

---
## Refinement #3: Restrict `PATCH /api/users/me` to name and email and remove the password endpoint

**Target Document:** `specs/requirements.md` (REQ-USER-02, REQ-USER-03)

**Issue Identified:**
- REQ-USER-03 specified `PATCH /api/users/me/password` with `current_password` and `new_password`. The brief does not include this endpoint, so it is out of scope.
- REQ-USER-02 did not say what happens when `password` is sent to `PATCH /api/users/me`. The brief requires `400 Bad Request`.

**Targeted Prompt:**
> `PATCH /api/users/me` updates only `name` and `email`. It must not change the password, and it must return `400 Bad Request` if `password` is included. Remove the out-of-scope `/api/users/me/password` route from `specs/requirements.md` (REQ-USER-02 and REQ-USER-03).

**Before:**
- REQ-USER-02: "update their own `name` and `email`". AC4 said `id`, `password_hash`, and `created_at` are ignored or rejected. Nothing covered `password`.
- REQ-USER-03 "Change password": AC1 `PATCH /api/users/me/password` returns `200` with a correct `current_password` and valid `new_password`. AC2 login works with the new password only. AC3 wrong `current_password` returns `400` or `403`. AC4 `new_password` under 8 characters returns `400`.

**After:**
- REQ-USER-02: the endpoint updates only `name` and `email`. AC4 states that a `password` field is always rejected (see REQ-USER-03).
- REQ-USER-03 is now "Password is not changeable through the profile endpoint". AC1: a `password` field in `PATCH /api/users/me` returns `400` with an `error` string. AC2: nothing is updated and `password_hash` is unchanged. AC3: `PATCH /api/users/me/password` is not defined and returns `404`. AC4: login still works with the original password.
- The `/api/users/me/password` endpoint and its `current_password` and `new_password` criteria are removed. REQ-USER-04 and REQ-USER-05 keep their numbers.

**Open items:**
- A request containing `password` is rejected as a whole, even when `name` or `email` is valid. This is an assumption. Confirm against the brief.
- `design.md` and `tasks.md` had no references to the removed endpoint and were not changed. `.kiro/steering` and `guidelines` files were also unchanged.
---
## Refinement #4: Document `CardPositionSchema` and the Server/Client Component data-fetching split

**Target Document:** `specs/design.md` (sections 1.3 D-04, 3.3, 3.5 Cards, 5.2, 5.5 to 5.8)

**Issue Identified:**
- `CardPositionSchema` appeared only as a label in the section 4.8 endpoint table. Its fields and validation rules were not documented under the Cards blueprint design, and section 3.3 said every `PATCH` schema loads with `partial=True`, which would make both fields optional.
- Section 5.2 stated that no page fetches authenticated data and that `API_BASE_URL` was unused. The brief requires `/` (Dashboard) and `/boards/[id]` (Board Detail) to be Server Components that fetch initial data through `API_BASE_URL`, while `CardDetailModal.tsx` and drag and drop are Client Components that use `NEXT_PUBLIC_API_BASE_URL`.
- The JWT lives in `localStorage` (A-02), which a Server Component cannot read, so the server fetch had no token.

**Targeted Prompt:**
> Review `specs/design.md` to verify two rubric-critical details. (1) Explicitly document `CardPositionSchema` (validating `column_id` as UUID and `order` as positive float > 0) under the Cards blueprint design. (2) Explicitly specify that `/` (Dashboard) and `/boards/[id]` (Board Detail) are Next.js Server Components that fetch initial data via `API_BASE_URL`, while `CardDetailModal.tsx` and drag-and-drop interactions are Client Components using `NEXT_PUBLIC_API_BASE_URL`. Update `specs/design.md` if needed.

**Before:**
- Section 4.8: `{"column_id": uuid, "order": float > 0}` (`CardPositionSchema`) in the table row only. No schema definition in section 3.5.
- Section 3.3: "Every `PATCH` schema is loaded with `partial=True`."
- D-04 and section 5.2: every `page.tsx` is a static shell with "no authenticated fetch". "In this design no page uses [`API_BASE_URL`] for authenticated data." `DashboardView` and `useBoard` fetched in the browser.

**After:**
- Section 3.5 Cards: new `CardPositionSchema(StrictSchema)` with `column_id = uuid_str(required=True)` and `order = order_field()` (float, `Range(min=0, min_inclusive=False)`, NaN rejected). It is loaded without `partial=True`. Missing fields, a non-UUID `column_id`, `order <= 0`, a non-number, or unknown keys return `400` before `move_card` runs. Section 3.3 points to it.
- Section 5.2: `/` and `/boards/[boardId]` are Server Components that read the `revotask_token` cookie, fetch `GET /api/boards` or `GET /api/boards/<id>` through `API_BASE_URL` (`cache: "no-store"`), and pass `initialBoards` or `initialBoard` to `DashboardView` or `BoardView`. `CardDetailModal.tsx` and the drag-and-drop code (`useDragAndDrop`, `CardItem`, `BoardColumn`) are Client Components that use `NEXT_PUBLIC_API_BASE_URL` and the `localStorage` token. Other pages and layouts stay static shells.
- D-04 and section 5.6: `AuthContext` mirrors the token to a `revotask_token` cookie on `login()` and removes it on `logout()`. If the cookie is missing or the server fetch fails, the page passes `null` and the client fetches as before.
- Section 5.8: `DashboardView`, `useBoard`, and `CardDetailModal` descriptions updated to match.

**Open items:**
- The cookie mirror is a design addition, not in the brief. It is not `HttpOnly` (JavaScript sets it), so its XSS exposure equals `localStorage`. An alternative is an `HttpOnly` cookie set by a Next.js route handler, which would change A-02. Confirm which the brief allows.
- `requirements.md` (A-02) and `tasks.md` were not changed. `tasks.md` needs tasks for the cookie, the server fetch in both pages, and `CardPositionSchema`.
- `.kiro/steering` and `guidelines` files were not changed.

---

## Refinement #5: Add explicit `BaseButton` enforcement and Playwright audit tasks

**Target Document:** `specs/tasks.md` (sections 5.2 and 6.2)

**Issue Identified:**
- The `BaseButton` rule appeared only inside FS-01 and FP-13 ("No raw `<button>` outside `BaseButton`"). No task checked `/my-tasks` or `/profile` specifically, and nothing enforced the rule automatically.
- The "no `page.waitForTimeout()`" rule was a note under section 6.2 with no task that checks it. No task required a `page.reload()` check that a dragged card keeps its position.

**Targeted Prompt:**
> Review `specs/tasks.md` and ensure there are explicit checklist tasks for (1) enforcing `<BaseButton>` usage across `/my-tasks` and `/profile` with zero raw `<button>` tags, and (2) auditing the Playwright E2E tests (`e2e/auth.spec.ts` and `e2e/kanban.spec.ts`) to confirm zero `page.waitForTimeout()` calls and verifying card position persistence after `page.reload()`.

**Before:**
- FP-10 (`/my-tasks`) and FP-11 (`/profile`) listed components only. FP-13 had one line: "No raw `<button>` outside `BaseButton`".
- Section 6.2 had the rule text "no `page.waitForTimeout()`" and no audit task. FT-11 step 5 asserted the card in the new column right after the drag, with no reload.

**After:**
- New task FP-14 with four sub-tasks: grep `/my-tasks` and `/profile` files for `<button`, replace hits with `<BaseButton>`, add an ESLint `no-restricted-syntax` rule that exempts only `BaseButton.tsx`, and add Vitest checks for `MyTasksView` and `ProfileForm`.
- New task FT-17 with five sub-tasks: grep `e2e/` for `waitForTimeout` (and fail CI on a match), add a `page.reload()` assertion to FT-11 step 5 that the card stays in the new column, assert order relative to neighbours after reload, and confirm `auth.spec.ts` uses only locator, URL, or response waits.

**Open items:**
- The request names `e2e/kanban.spec.ts`. The spec defines `e2e/kanban-journey.spec.ts` (FT-11), and FT-17 targets that file. Confirm whether to rename it.
- The ESLint rule and the CI grep step are additions beyond the request. Remove them if only a one-time audit is wanted.
- FT-11 itself was not edited. The reload check is carried by FT-17.
- `requirements.md`, `design.md`, `.kiro/steering`, and `guidelines` files were not changed.


---

## Refinement #6: UAT fixes for board rename (BRD-01) and add-member by email (BRD-02)

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/blueprints/boards/`, `frontend/app/boards/[id]/page.tsx`, `frontend/components/boards/BoardMembersModal.tsx`)

**Issue Identified:**
- BRD-01: `PATCH /api/boards/<id>` existed, but `/boards/[id]` had no control to call it, so an admin could not rename a board.
- BRD-02: Adding a member by email showed "Something went wrong". The boards blueprint had no `/api/boards/<id>/members` routes, `AddMemberSchema`, or member service functions, so the frontend's `{ email, role }` request did not reach a handler and the toast fell back to the generic message.

**Before:**
- `/boards/[id]` showed the board name with Analytics, Manage Members, and Delete Board buttons and no rename option.
- `POST /api/boards/<id>/members` with `{ email, role }` failed. `GET /api/boards/<id>/members` also had no handler, so the member list stayed empty.

**After:**
- `/boards/[id]` shows a "Rename" `<BaseButton>` to board admins. It opens a `<BaseModal>` form (no raw `<button>`) that calls `PATCH /api/boards/<id>` with `{ name }`, updates the heading state immediately, and shows a success toast through `lib/toast.ts`. Errors go through `useErrorHandler`.
- `AddMemberSchema` (`StrictSchema`) takes `email` (trimmed, lowercased) and `role` (`member` or `admin`, default `member`). `service.add_member` requires board admin (`403`), looks up `User.email` case-insensitively, and returns `404 {"error": "User not found"}` for an unregistered email and `409` for an existing member. A previously removed member is restored. It returns `201 {"data": {user_id, name, email, role}}`.
- The `board_member_added` notification is created in the same transaction through `notify()`, which skips a self-notification and truncates the message to 255 characters.
- Added `GET`, `PATCH`, and `DELETE` member routes that the frontend already calls. Demoting or removing the last admin returns `400`.
- `BoardMembersModal` shows a success toast after a member is added.
- New tests in `backend/tests/test_boards_columns.py` (`TestRenameBoard`, `TestAddMemberByEmail`). `pytest -v` and `npm run build` pass.

**Open items:**
- The last-admin guard and the member list, update, and delete routes go beyond the two reported defects. They were needed because the frontend already calls them.
- `requirements.md`, `design.md`, and `tasks.md` were not changed.


---

## Refinement #7: UAT fixes for column management UI (COL-01, COL-02, COL-03)

**Target Document:** `specs/CHANGELOG.md` (implementation: `frontend/app/boards/[id]/page.tsx`, `frontend/components/boards/KanbanBoard.tsx`, `frontend/components/boards/KanbanColumn.tsx`)

**Issue Identified:**
- The columns blueprint already served `POST /api/boards/<id>/columns`, `PATCH /api/columns/<id>`, `PATCH /api/boards/<id>/columns/reorder`, and `DELETE /api/columns/<id>`. UAT found that `/boards/[id]` called none of them. E2E tests had seeded columns through the API, so the missing UI went unnoticed.

**Before:**
- `/boards/[id]` could not create, rename, reorder, or delete a column. A board with no columns showed only "This board has no columns yet."

**After:**
- A "+ Add Column" `<BaseButton>` is visible to every board member (`admin` and `member`). It opens a `<BaseModal>` form that posts `{ name }`, appends the column to state, and shows a toast through `lib/toast.ts`.
- Each column header has `<BaseButton>` controls: Rename (`<BaseModal>`, `PATCH /api/columns/<id>`, `{ name }`), move left and right (`PATCH /api/boards/<id>/columns/reorder`, `{ column_id, order }`), and Delete (`variant="destructive"`, confirmation `<BaseModal>`, `DELETE /api/columns/<id>`).
- Reorder computes the FLOAT `order` with `computeOrder` (midpoint of the new neighbours), updates state first, rolls back on `ApiError`, and applies any `rebalanced` orders the server returns. The order persists after reload because the server stores it.
- The empty-board message no longer hides the controls. No raw `<button>` was added. `npm run build` and `eslint` pass.

**Open items:**
- Reordering uses move left/right buttons, not drag-and-drop of whole columns.
- Delete is available to any member because `columns/service.py` only requires membership. Restrict it to admins if that is not intended.
- No Playwright or Vitest test covers the new controls.


---

## Refinement #8: UAT fix for column reordering (COL-02)

**Target Document:** `specs/CHANGELOG.md` (implementation: `frontend/components/boards/KanbanColumn.tsx`, `frontend/components/boards/KanbanBoard.tsx`)

**Issue Identified:**
- The column header had no reorder control wired to `PATCH /api/boards/<id>/columns/reorder`, so the backend `FLOAT` order endpoint could not be used from `/boards/[id]`.

**Backend contract (checked, unchanged):**
- `ColumnReorderSchema` takes `{ column_id (UUID), order (float > 0) }` and rejects unknown keys. `service.reorder_column` requires board membership, returns `400` for a column from another board, sets `Column.order`, rebalances to `1000.0, 2000.0, ...` when a neighbour is closer than `1e-6`, commits, and returns `{"data": {...column, "rebalanced": [...]}}`.
- Existing `TestColumnReorder` tests cover the order change, the persisted order in `GET /api/boards/<id>`, rebalancing, validation, and access.

**Before:**
- Column headers showed only the name and card count. Column order could not change from the UI.

**After:**
- Each header has `<BaseButton>` controls with `aria-label="Move column left"` (←) and `aria-label="Move column right"` (→). Move left is disabled on the first column and move right on the last.
- A click updates React state first, using the midpoint `order` between the new neighbours (`computeOrder`), then sends `{ column_id, order }`. On `ApiError` the previous state is restored and `useErrorHandler` shows the toast. Rebalanced orders from the server replace the local values.
- The order is stored as `FLOAT`, so a reload returns the same sequence.

**Open items:**
- The endpoint moves one column per request, so the request carries the moved column's id and new `order`, not the full list.
- The control was first added in Refinement #7. This round fixed the exact `aria-label` values. No Playwright test covers it yet.


---

## Refinement #9: Per-board contextual RBAC for columns and card deletion

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/blueprints/columns/service.py`, `backend/app/blueprints/cards/service.py`, `frontend/app/boards/[id]/page.tsx`, `frontend/components/boards/KanbanBoard.tsx`, `KanbanColumn.tsx`, `CardDetailModal.tsx`)

**Issue Identified:**
- Column create, rename, reorder, and delete, and card delete, required only board membership. An invited `member` could change the board's workflow columns and delete cards.

**Before:**
- Any board member could call `POST /api/boards/<id>/columns`, `PATCH /api/columns/<id>`, `PATCH /api/boards/<id>/columns/reorder`, `DELETE /api/columns/<id>`, and `DELETE /api/cards/<id>`.
- `/boards/[id]` showed the column controls to everyone, and `CardDetailModal` showed "Delete card" to everyone.

**After:**
- The four column endpoints require `BoardMember.role == "admin"` on that board. A `member` gets `403 {"error": "Only board admins can manage columns"}`. `DELETE /api/cards/<id>` gets `403 {"error": "Only board admins can delete cards"}` for a `member`. A non-member still gets the generic `403`, and a missing board, column, or card still gets `404`.
- Card create, edit, position (drag and drop), and comments stay open to all members.
- The role is read from the board's own membership. A user who creates a board is its `admin`, so a `member` elsewhere has full rights on boards they create.
- In the UI, `isAdmin` (board `role === "admin"`) gates "+ Add Column", the column Rename, ← and → and Delete controls, and "Delete card" in `CardDetailModal`. All use `<BaseButton>`. No raw `<button>` was added.
- New tests in `backend/tests/test_columns.py` and `backend/tests/test_cards.py`. `test_member_can_create_column` in `test_boards_columns.py` asserted the old behaviour and now expects `403`.

**Open items:**
- The UI gating only hides controls. The API checks above enforce the rule.
- Comment authors who are not admins can still delete their own comments, as before.
- `requirements.md`, `design.md`, and `tasks.md` were not changed.


---

## Refinement #10: Restrict card detail editing to board admins

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/blueprints/cards/service.py`, `frontend/components/boards/CardDetailModal.tsx`)

**Issue Identified:**
- `PATCH /api/cards/<id>` required only board membership, so a `member` could change a card's title, description, due date, and assignee.

**Before:**
- Board members could edit card titles, descriptions, and assignees through the API and through the editable fields and Save button in `CardDetailModal`.

**After:**
- `update_card` requires `BoardMember.role == "admin"` on the card's board. A `member` gets `403 {"error": "Only board admins can edit card details"}`, and the check runs before body validation. A non-member still gets the generic `403`.
- `PATCH /api/cards/<id>/position` is unchanged: any member can drag and drop, and a non-member gets `403`.
- `CardDetailModal` disables the title, description, and assignee fields when `isAdmin` is false, shows a read-only note, and hides Save and Delete card. `save` also returns early for non-admins. `CommentList` and the add-comment form stay enabled, so members can still post and manage their own comments. Cards stay draggable on `/boards/[id]`. No raw `<button>` was added.
- `backend/tests/test_cards.py` now covers: member `PATCH` gets `403` and the card is unchanged, admin `PATCH` gets `200`, member move via `/position` gets `200`, and a non-member move gets `403`. The earlier assertion that a member could edit a card was replaced.

**Open items:**
- The card has no other editable metadata in the UI. `due_date` is accepted by the API but has no field in `CardDetailModal`, so the API check covers it.
- The member Playwright flow was not updated.


---

## Refinement #11: Assignee-based drag-and-drop for board members

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/blueprints/cards/service.py`, `frontend/hooks/useDragAndDrop.ts`, `frontend/components/boards/KanbanBoard.tsx`, `KanbanCard.tsx`)

**Issue Identified:**
- `PATCH /api/cards/<id>/position` required only board membership, so a `member` could move any card on the board.

**Before:**
- Board members could drag and drop any card, assigned to them or not. Every card was `draggable` and showed `cursor-grab`.

**After:**
- `move_card` allows a board `admin` to move any card. A `member` can move a card only when `str(card.assignee_id) == str(user_id)`. An unassigned card or one assigned to someone else returns `403 {"error": "Board members can only move cards assigned to themselves"}`. A non-member still gets the generic `403`, and a card moved to another board still gets `400`.
- `useDragAndDrop(columns, setColumns, isAdmin)` computes `canDrag = isAdmin || (Boolean(card.assignee_id) && card.assignee_id === user?.id)`. It sets `draggable={canDrag}` and `onDragStart` calls `preventDefault()` when `canDrag` is false. `KanbanCard` uses `cursor-grab` when draggable and `cursor-default` otherwise. No raw `<button>` was added.
- Tests in `backend/tests/test_cards.py`: member gets `403` for an unassigned card and for a card assigned to another user, and `200` for a card assigned to them. Admin gets `200` for any card. `test_member_can_move` in `test_cards_position.py` expected the old rule and now assigns the card to the member first.

**Open items:**
- An admin can still change a card's assignee, which changes who can move it. This follows from the rule.
- The frontend check uses `card.assignee_id` from loaded board data, so a reassignment made elsewhere applies after the next load. The API enforces the rule either way.
- The Playwright drag test logs in as a single user. It was not run against the new rule.


---

## Refinement #12: SaaS workspace UI redesign

**Target Document:** `specs/CHANGELOG.md` (implementation: `frontend/components/layout/`, `frontend/context/WorkspaceContext.tsx`, `frontend/components/boards/`, `frontend/app/`)

**Issue Identified:**
- The frontend used a plain top navbar and a single ungrouped Kanban layout, with no persistent navigation, no project list, and no list view.

**Before:**
- Basic layout: a top `Navbar` with Boards, My tasks, Profile and Logout buttons. Boards were reachable only from the home page. Columns were plain grey, cards showed only title, assignee name and a Done/Open badge, and there was only the Kanban view.

**After:**
- `AppShell` wraps `/`, `/boards/[id]`, `/my-tasks` and `/profile`: a left `Sidebar` (`bg-slate-50 border-r border-slate-200`), a `TopBar` (breadcrumb, `NotificationBell`, user avatar and name) and a white canvas. Below `md` the sidebar is a slide-over drawer opened by a `BaseButton` menu toggle.
- Sidebar sections: workspace header, General (Home, My Tasks, and Analytics and Team Settings for a board `admin`), Projects (boards from `GET /api/boards`, active one `bg-blue-50 text-blue-600`, `+` button opening the Create Board modal), System (Settings, Logout).
- `WorkspaceContext` holds the boards list and the single Create Board modal, and receives the open board from `/boards/[id]` so the sidebar and breadcrumb can use it.
- Board page: bold title, "Monitor all of your tasks here.", member avatars, admin-only Invite, Rename and Delete Board. The toolbar has Kanban View (default) and List View tabs, the 300 ms debounced search, and admin-only + Add Column and + Create Task. The New card modal gained a Column select.
- Columns cycle blue, amber, rose and emerald pastel headers with a task-count `BaseBadge`. Cards are white `rounded-xl` with description, assignee avatar, created date and Done/Open badge. `ListView` renders each column as a collapsible section with a table (Task Name, Description, Assignee, Created, Chat, Open).
- RBAC is unchanged: column create, rename, delete and reorder, card create and `CardDetailModal` editing are admin-only in the UI (the backend enforces the same). Card drag and drop is allowed for admins on any card and for members only when `card.assignee_id` is the current user. "Add card" is now hidden for members.
- No raw `<button>` outside `BaseButton.tsx`. E2E selectors (labels, button names, region names, "Search cards", "Logout", bell label) are preserved. Sidebar projects are `BaseButton`s rather than links so the home-page board link stays the only link matching a board name. `Navbar.tsx` was removed.

**Open items:**
- Column reorder (← / →) stays admin-only. The backend (`PATCH /api/boards/<id>/columns/reorder`) returns 403 for members, and backend changes were out of scope.
- The API does not return a comment count on cards. `Card.comment_count` is optional and the Chat badge renders only when it is present, so it is currently hidden in Kanban and shows "—" in List View.
- The list view does not support drag and drop.


---

## Refinement #13: Minimalist design system and multi-device responsiveness

**Target Document:** `specs/CHANGELOG.md` (implementation: `frontend/components/shared/`, `frontend/components/layout/`, `frontend/components/boards/`, `frontend/app/`, `frontend/lib/ui.ts`, `.kiro/steering/frontend.md`)

**Issue Identified:**
- The UI had no consistent visual hierarchy or spacing rhythm, used mixed gray/blue palettes, and adapted poorly to tablet and mobile (fixed-width columns, a wide table, a sidebar that switched at `md`).

**Before:**
- Basic layout: blue/gray styling, 44 px buttons with ring borders, three button variants, loosely styled badges and modals, pastel column headers, full-bleed pages, a List View table that scrolled sideways on phones, and auth cards at `max-w-sm`.

**After:**
- `BaseButton`: slate-900 `primary`, bordered `secondary`, new `ghost`, rose `destructive`; `rounded-lg`, `transition-all duration-150`, `active:scale-[0.99]`, indigo focus ring, `h-10` on mobile and `min-h-[38px]` from `sm`. The steering file now lists `ghost`.
- `BaseBadge`: low-contrast `ring-1 ring-inset` pills with `tabular-nums`. `BaseModal`: `bg-slate-900/40 backdrop-blur-xs` backdrop, `rounded-2xl` dialog, `p-5 sm:p-6`, `max-h-[90vh]` scrolling, stacked footer buttons on phones.
- `AppShell`: `#FAFAFA` canvas. The fixed `w-64` sidebar appears at `lg` and up. Below `lg` a sticky `h-14` header holds a menu `BaseButton` that opens a `max-w-xs` slide-over drawer with a blurred backdrop. The drawer closes when the route changes (it is open only for the path it was opened on). The header carries the breadcrumb, `NotificationBell` and a compact avatar. Active project: `bg-slate-100` with an indigo dot.
- Pages: content is `max-w-6xl` inside shell padding `px-4 sm:px-6 lg:px-8 py-6 sm:py-8`. Board cards use a `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` grid with a hover lift. Auth cards are `max-w-md rounded-2xl` on `#FAFAFA`. Inputs share one indigo-focus style. The board header and toolbar stack on phones and wrap without horizontal page overflow. The view tabs use a slate underline.
- Kanban: columns are `w-[84vw] sm:w-80` with `snap-x snap-mandatory sm:snap-none`, a status dot and a count badge. Cards are `rounded-xl` with `cursor-grab active:cursor-grabbing` when draggable and `cursor-default opacity-90` when not.
- List View: a fixed-layout table from `md`, stacked task cards below `md`.
- RBAC and E2E selectors are unchanged (button names, region names, "Search cards", "Logout", dialog titles, bell label). Zero raw `<button>` outside `BaseButton.tsx`.

**Open items:**
- Column reorder (← / →) is still admin-only in the UI. The backend returns 403 for members on the reorder endpoint, so exposing it to members needs a backend change.
- Login and register errors still appear only as toasts. An inline copy would duplicate the text the E2E test matches with a strict `getByText`.
- The Chat badge stays hidden until the API returns a comment count.
- The Playwright suite and a visual check at 390, 768, 1280 and 1536 px were not run in this change.


---

## Refinement #14: lucide-react iconography

**Target Document:** `specs/CHANGELOG.md` (implementation: `frontend/package.json`, `frontend/components/layout/`, `frontend/components/boards/`, `frontend/components/notifications/NotificationBell.tsx`, `frontend/components/shared/BaseModal.tsx`, `frontend/app/`)

**Issue Identified:**
- Navigation, board controls and cards relied on text only, plus a few emoji and Unicode glyphs (`☰`, `🔔`, `💬`, `←`, `→`, `×`, `▸`, `▾`, `+`) that rendered inconsistently.

**Before:**
- No icons. Buttons and links were text-only or used emoji and Unicode symbols as icons.

**After:**
- `lucide-react` is a dependency. Every icon uses `strokeWidth={1.75}` and `h-4 w-4` (buttons, inline metadata) or `h-5 w-5` (headers, brand, menu, bell). Lucide marks icons `aria-hidden`, so accessible names are unchanged.
- Sidebar: `Layers` brand, `Home`, `CheckSquare`, `BarChart3`, `Users`, `FolderKanban` per board, `Plus` (Add project), `Settings`, `LogOut`. A new `Close menu` `BaseButton` with `X` closes the drawer below `lg`. The top bar uses `Menu`, `ChevronRight` breadcrumb separators and `Bell` in `NotificationBell`.
- Board page: `Kanban` and `List` on the view tabs, a leading `Search` icon in the search field, `UserPlus` (Invite), `Pencil` (Rename), `Trash2` (Delete Board), `Plus` on Add Column and Create Task. Columns use `ArrowLeft` and `ArrowRight` (same `aria-label`s), `Pencil`, `Trash2` and `Plus` on Add card.
- Cards: `Calendar` beside the created date, `MessageSquare` in the comment badge, `GripVertical` when the card is draggable and `Lock` when it is not. List View rows use `Calendar`, `MessageSquare` and `ChevronDown`/`ChevronRight` for collapsing.
- Dashboard: `FolderKanban`, `ArrowUpRight`, `Plus` on Create Board. My Tasks: `FolderKanban` group headers and `Calendar` on due dates. Profile: `User` and `Mail`. `BaseModal` close uses `X`, comments use `Send`, `Pencil` and `Trash2`.
- Every icon button is a `BaseButton`, with zero raw `<button>` outside `BaseButton.tsx`. Button names, `aria-label`s, placeholders and roles that the E2E tests and unit tests use are unchanged. RBAC and drag-and-drop rules are unchanged.

**Open items:**
- The literal `+` / `←` / `→` glyphs were replaced by icons, so "+ Add Column" and "+ Create Task" are now "Add Column" and "Create Task" with a `Plus` icon.
- My Tasks items use `Columns3` for the column name instead of `MessageSquare`. The My Tasks API returns no comment count, so a chat icon there would be misleading.
- The `Lock` icon appears on any card a member cannot drag, including unassigned cards, because both cases are non-draggable.
- The Playwright suite was not run in this change.


---

## Refinement #15: Member column reorder, column header redesign, comment notifications for admins

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/blueprints/columns/service.py`, `backend/app/blueprints/notifications/service.py`, `backend/app/blueprints/comments/service.py`, `frontend/components/boards/KanbanColumn.tsx`)

**Issue Identified:**
- Members could not reorder columns, the column header was crowded with four inline buttons, and board admins were not told about new comments unless they were the card assignee.

**Before:**
- `PATCH /api/boards/<id>/columns/reorder` returned `403 {"error": "Only board admins can manage columns"}` for a `member`. The ← → Rename and Delete buttons were stacked under the column title and shown to admins only.
- `create_comment` created a notification only when the card had an assignee, and only for the assignee.

**After:**
- Reorder: `reorder_column` calls `require_member`, so any board member gets `200` and a non-member still gets `403`. Create (`POST`), rename (`PATCH /api/columns/<id>`) and delete (`DELETE`) still return `403` for a `member`.
- Column header: left zone is a status dot, a truncated title and a count `BaseBadge`. Right zone is `h-7 w-7` ghost icon `BaseButton`s for `Move column left` and `Move column right` (disabled at the ends), shown to every member and using the existing optimistic update with rollback. Admins also get a `Column actions` (`MoreHorizontal`) button that opens a `w-40` popover menu with Rename and Delete items. The menu closes on outside click, Escape, or after an action. The items keep the `Rename <name>` and `Delete <name>` aria-labels. No raw `<button>` was added.
- Notifications: `notify_comment_added` now targets the card assignee plus every active board `admin`, deduplicated, and skips the commenter (existing `notify` rule). One `comment_added` notification per recipient is added in the same transaction as the comment, with the message `<name> commented on "<card title>"`. `create_comment` calls it for every comment, not only on assigned cards.
- Tests: `test_columns.py` checks member reorder returns `200` and persists, a non-member gets `403`, and member create, rename and delete still return `403`. `test_comments.py` checks that a member's comment shows up for the admin in `GET /api/notifications` with `unread_count` 1, that the author gets nothing, that an assignee who is also an admin is notified once, that all admins plus the assignee are notified, and that a rejected non-member comment creates nothing. The old "own assigned card creates no notification" test now asserts only that the commenter is not notified, because the board admin is. `frontend/tests/KanbanColumn.test.tsx` covers the member and admin headers and the menu closing.

**Open items:**
- Admins now receive a notification for every comment on any card of their boards, which can be noisy on busy boards. There is no per-user mute setting.
- Playwright was not run in this change.


---

## Refinement #16: Per-user FLOAT column ordering

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/models/user_column_order.py`, `backend/migrations/versions/7f22ee303e8b_add_user_column_orders_table.py`, `backend/app/blueprints/columns/service.py`, `routes.py`, `backend/app/blueprints/boards/service.py`, `schema.py`)

**Issue Identified:**
- Column order was one shared value per board, so a member's reorder would change the layout for everyone, and the reorder endpoint had only just been opened to members.

**Before:**
- `PATCH /api/boards/<id>/columns/reorder` wrote `Column.order`, which every user of the board saw. `GET /api/boards/<id>` sorted columns by `Column.order`.

**After:**
- New `UserColumnOrder` model and `user_column_orders` table (UUID `id`, `user_id`, `board_id`, `column_id`, `order` FLOAT, audit columns, indexes on the three foreign keys, `UNIQUE (user_id, column_id)`), created by migration `7f22ee303e8b` and applied with `flask db upgrade`. It is exported from `app.models`.
- Reorder: any board member (`require_member`, no role check) gets `200`; a non-member gets `403`. The service upserts the caller's `UserColumnOrder` row with the new FLOAT order. When another column is closer than `1e-6` in the caller's effective order, it rebalances the caller's rows to `1000.0, 2000.0, ...` in the same transaction. Other users' rows and `Column.order` are never written. The response `order` and `rebalanced` use the caller's values.
- Board fetch: `get_board_detail` loads the caller's `UserColumnOrder` rows, sorts columns by their order and falls back to `Column.order` for columns they never moved (including columns added later). Each column is serialized with its effective order. The effective value is set as a transient attribute, so no default order is modified.
- Column create, rename and delete stay admin-only (`403` for members). The frontend arrows were already shown to every member and have no `isAdmin` check; they use the existing optimistic update with rollback, and the order now survives a reload through the per-user rows.
- Tests (`test_columns.py`): member reorder returns `200` and the member's `GET` reflects it; the admin's `GET` is unchanged; admin and member keep independent orders; `Column.order` is unchanged; repeated reorders update one row; a new column appears at its default position; a member's rebalance does not affect the admin. `pytest`: 193 passed.

**Open items:**
- A column added after a user customised their order lands by its default order, which can fall between that user's columns rather than at the end. The user can drag it.
- There is no "reset to board default" action. `user_column_orders` rows for a deleted column stay (soft delete) and are ignored.
- Playwright was not run in this change.


---

## Refinement #17: Pre-deployment production readiness audit

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/__init__.py`, `backend/Procfile`, `backend/.env.example`, `frontend/.env.example`, `frontend/.gitignore`, `guidelines/`, `.kiro/steering/`, `specs/`)

**Issue Identified:**
- CORS allowed a single `FRONTEND_URL` origin and had no `supports_credentials`, there was no `Procfile`, `frontend/.gitignore` ignored `frontend/.env.example`, and the env examples did not document `CORS_ORIGINS`.

**Before:**
- `create_app` required `FRONTEND_URL` and restricted `/api/*` to that one origin. Railway had no start command in the repo. `backend/.env.example` and `frontend/.env.example` had no trailing newline and no `CORS_ORIGINS`.

**After:**
- `backend/app/__init__.py`: `normalize_database_url` rewrites a leading `postgres://` to `postgresql://`. `parse_origins` splits `CORS_ORIGINS` on commas, trims spaces and trailing slashes, and defaults to `http://localhost:3000` (`FRONTEND_URL` still works as a fallback). Flask-CORS uses that list with `supports_credentials=True`. The repo has no `backend/config.py`; this logic stays in `app/__init__.py`.
- `backend/Procfile`: `web: FLASK_APP=run.py flask db upgrade && gunicorn run:app --bind 0.0.0.0:${PORT:-8000} --workers 2`. `gunicorn==23.0.0` is already in `requirements.txt`. A local gunicorn run returned `200` on `/api/health` with the matching `Access-Control-Allow-Origin` and `Access-Control-Allow-Credentials: true`.
- Migrations: `4400a5ed42d9` and `7f22ee303e8b` (`user_column_orders`) are present and the latter is the head.
- Env files: `backend/.env.example` documents `DATABASE_URL`, `JWT_SECRET_KEY`, `JWT_ACCESS_TOKEN_EXPIRES`, `CORS_ORIGINS`; `frontend/.env.example` documents `API_BASE_URL` and `NEXT_PUBLIC_API_BASE_URL`. Both use placeholder values.
- Git hygiene: root `.gitignore` already excludes `.env`, `.env.*`, `__pycache__/`, `.next/`, `node_modules/` and leaves `frontend/playwright-report/` unignored. `frontend/.gitignore` now adds `!.env.example`. `backend/.env` and `frontend/.env.local` are not tracked.
- Docs: `guidelines/backend.md` and `.kiro/steering/backend.md` describe `CORS_ORIGINS`, credentials and the URL rewrite. `guidelines/frontend.md` lists the `ghost` variant like the steering copy. `specs/design.md`, `requirements.md` and `tasks.md` use `CORS_ORIGINS`, `run.py` and the `Procfile` instead of `FRONTEND_URL`, `wsgi.py` and `railway.json`. All three guideline files match the steering files again. `VIOLATION_REPORT.md` is unchanged.
- Tests: `backend/tests/test_production_config.py` covers URL normalisation, origin parsing, the localhost default, CORS and credentials headers for allowed and disallowed origins, and the Procfile command. `pytest`: 199 passed. Frontend: 19 tests passed, `npm run build` and `eslint` clean.

**Open items:**
- `frontend/playwright-report/` is untracked, not ignored; commit it when a report you want to keep exists.
- The Playwright suite and a real deploy to Railway and Vercel were not run. Set `CORS_ORIGINS` on Railway to the Vercel URL, and `API_BASE_URL` and `NEXT_PUBLIC_API_BASE_URL` on Vercel to the Railway URL.
- `JWT_SECRET_KEY` in the local `backend/.env` should be replaced with a fresh random value in production.


---

## Refinement #18: Task priority and due dates, activity log, review workflow

**Target Document:** `specs/CHANGELOG.md` (implementation: `backend/app/models/card.py`, `card_activity.py`, `notification.py`, `backend/migrations/versions/53bd7769858a_*`, `backend/app/blueprints/cards/`, `frontend/components/boards/CardDetailModal.tsx`, `CardBadges.tsx`, `KanbanCard.tsx`, `ListView.tsx`)

**Issue Identified:**
- Cards had no priority, no overdue signal, no audit trail, and no way for an assignee to hand work over for sign-off. A member could drag any assigned card into "Done" without approval.

**Before:**
- `Card` had `due_date` (accepted by the API, not shown in the UI) but no priority or review state. The card detail "activity" was a derived list of the last 10 events. Notifications supported only `card_assigned`, `comment_added` and `board_member_added`.

**After:**
- Models and migration: `Card.priority` (`low|medium|high|urgent`, default and server default `medium`), `Card.review_status` (`none|in_review|approved|changes_requested`, default `none`), `Card.review_note` (Text, nullable), with CHECK constraints. New `CardActivity` model and `card_activities` table (UUID id, `card_id` indexed, `actor_id`, `action`, `detail`, audit columns). Migration `53bd7769858a` also widens `ck_notifications_type` by hand (Alembic does not diff CHECK constraints) with three new types: `review_requested`, `review_approved`, `review_changes_requested`. It was applied, downgraded and re-applied against Postgres, and a follow-up `flask db migrate` found no drift. Existing rows get the server defaults.
- Create and update schemas accept optional `priority` (validated) and `due_date` (ISO datetime or a plain `YYYY-MM-DD`, read as midnight UTC). Omitted priority becomes `medium`. Card responses now include `priority`, `due_date`, `review_status`, `review_note` and `is_overdue` (`due_date` is past, review is not `approved`, and the column is not named "done", case-insensitive).
- Activity log: `CardActivity` rows are written when a card is created, when priority, due date or assignee change, when it moves between columns, and on each review step. `GET /api/cards/<id>/activities` returns them oldest first with `actor_name`, for any board member.
- `POST /api/cards/<id>/submit-review` (optional `note`): assignee or board admin only, `403` otherwise. It is allowed from `none` or `changes_requested` and returns `400` if the card is already in review or approved. It sets `in_review`, stores the note, logs the step and notifies every board admin except the submitter.
- `POST /api/cards/<id>/review` (`decision` = `approve` or `reject`, optional `feedback`): board admins only (`403` for members). Approve sets `approved`, moves the card to the end of the active "Done" column if one exists (case-insensitive, FLOAT order `last + 1000`), sets `completed_at`, logs "approved task and marked Done" and notifies the assignee. Reject needs non-empty feedback (`400` otherwise), sets `changes_requested` with `review_note`, moves the card to "In Progress" (or "To Do"), clears `completed_at`, logs "requested changes: <feedback>" and notifies the assignee.
- Done gate: `PATCH /api/cards/<id>/position` returns `403 {"error": "Tasks must be approved by a board admin before moving to Done"}` when a `member` moves a card into a "Done" column and the card is not `approved`. Admins are not restricted.
- Frontend: Kanban cards and List View show a priority `BaseBadge` (Low neutral, Medium indigo, High amber, Urgent rose), the due date with a `CalendarClock` icon, a rose Overdue badge and a review-status badge (In Review amber, Changes Requested rose, Approved emerald). List View gained Priority and Due Date columns, and the stacked mobile cards show the same tags. `BaseBadge` gained an `info` tone. `CardDetailModal` lets admins edit priority and due date (read-only for members), shows the assignee a Submit for Review box (with the admin's feedback banner after `changes_requested`), shows admins a Quality Review panel with Approve & Mark Done and Request Changes, and switches between Comments and Activity Log with `BaseButton` tabs. The board page moves a card between columns in local state after an approval or rejection. No raw `<button>` was added, and all existing E2E labels (`Title`, `New comment`, `Post comment`, `Close`, `Comments (n)`, `Open card <title>`) are unchanged.
- Tests: `backend/tests/test_cards.py` covers priority and due-date persistence, `is_overdue`, invalid priority, activity entries for create, update and move, submit-review (`200`, admin notification, `403` for another member, no resubmit), approve (moves to Done and notifies the assignee), reject (`400` without feedback, `200` moves to In Progress or To Do and notifies the assignee) and the Done gate. `pytest`: 223 passed. Frontend: 27 tests passed, `npm run build` clean.

**Open items:**
- The old derived `activity` list in `GET /api/cards/<id>` is unchanged. The new Activity Log tab reads the persisted `CardActivity` table, so cards created before this migration have an empty log.
- Admins can still approve a card that was never submitted, and can drag cards to Done directly.
- A member's drag into "Done" is rejected by the API and rolled back with an error toast, rather than being blocked in the UI.
- Playwright was not run in this change.
