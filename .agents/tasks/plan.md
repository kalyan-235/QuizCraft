# Implementation Plan — Guest flow fix, Student groups, Targeted host with waiting room

Repo explored end-to-end (all backend models/controllers/routes/sockets, all frontend pages/components/services/tests, both package.json files, README). No AGENTS.md/CONTRIBUTING/.kiro steering files exist in the repo. Key facts grounding this plan:

- Existing approval machinery already exists: `joinSession` creates every participant with `approvalStatus: "PENDING"`, emits `join-request` to room `host:<sessionId>`, and the admin decides via socket event `teacher:decide` (Host.jsx renders requests/players from `teacher:host`). We keep this mechanism and extend it; we do NOT invent a parallel one.
- `QuizSession` model has no join-mode fields today; all new fields are additive with defaults so pre-existing documents behave as `joinMode: "open"`.
- Auth on the client: `AuthContext` (localStorage `quizcraft_token`/`quizcraft_user`, `/auth/me` re-validation), guest player session in `sessionStorage["quizcraft_player"]` (Join.jsx writes it, Play.jsx reads it).
- Frontend tests (`frontend/tests/pageLayout.test.js`) render `Home.jsx` to static markup and assert `/join` and `/login` links exist when no user is logged in. Therefore the guest redirect on `/` and `/student` MUST be implemented with `useEffect` + `navigate("/join")`, never by conditionally rendering nothing — otherwise the page renders empty markup and the tests fail.
- Kahoot design system confirmed in `frontend/src/styles.css`: `--k-purple-1/--k-purple-2/--k-gold`, glass panels (`.panel`), `.button .button-primary/.button-outline/.button-small`, `.stat-card`, `.avatar-choice`, `.player-chips`, `.join-request`, `.status-pill`, `.empty-state`. New CSS is appended, never removing existing rules. No new npm dependencies (frontend deps already include axios/lucide-react/socket.io-client; backend has express/mongoose/jwt/socket.io).
- Route/path collision check: `sessionRoutes` uses `GET /:id` (single segment) so `POST /host-targeted` and `GET /:sessionId/waiting-room` cannot collide; `adminRoutes` mounts under `/api/admin` with `requireAuth + allowRoles("admin")` already applied at router level.

## Contracts (authoritative)

REST (all admin-guarded unless noted):

- `GET /api/admin/groups` → `{ groups: [{ _id, name, memberIds, memberCount }] }`
- `POST /api/admin/groups` body `{ name, memberIds: [userId] }` → 201 `{ group }` (400 when name missing/dup or members empty/invalid)
- `PUT /api/admin/groups/:id` body `{ name?, memberIds? }` → `{ group }`
- `DELETE /api/admin/groups/:id` → `{ message: "Group deleted" }`
- `POST /api/sessions/host-targeted` body `{ quizId, joinMode: "open"|"approval"|"targeted", joinLimit?: number|null, targetedStudentIds?: [userId], groupId?: id }` → 201 `{ session }` (session contains `gamePin`, `_id`, `joinMode`, `joinLimit`, `targetedStudentIds`); resolves `groupId` to that group's `memberIds` and merges into `targetedStudentIds`.
- `joinSession` (existing `POST /api/sessions/join`) gains, before creating the participant:
  - `joinMode === "targeted"` and (`req.user` missing or `String(req.user._id)` not in `session.targetedStudentIds.map(String)`) → `403 { message: "Not invited to this quiz" }`
  - `joinLimit` set and approved-participant count >= joinLimit → `403 { message: "Room is full" }`
  - `joinMode === "approval"` or `"targeted"` → participant stays `PENDING` and session gains `pendingRequests` entry `{ userId, displayName, avatarId, participantId, requestedAt }` + emit `join-request` (existing behaviour preserved); `joinMode === "open"` (or unset, legacy docs) → participant created directly `APPROVED` and emit `player-approved` to the session room so hosts see instant joins.
- `GET /api/sessions/:sessionId/waiting-room` → `{ session: { joinMode, joinLimit, gamePin }, participants: [approved Participant docs], pendingRequests: [...] }`
- `POST /api/sessions/:sessionId/waiting-room/approve/:userId` → moves pending request + matching PENDING participant to APPROVED, emits `join-approved` to `user:<userId>` room `{ sessionId, gamePin }` and existing `join-decision { approvalStatus: "APPROVED" }` to `player:<sessionId>:<participantId>`; → `{ message: "Student approved" }`
- `POST /api/sessions/:sessionId/waiting-room/reject/:userId` → participant set REJECTED, pending entry removed, emits `join-rejected { reason: "The admin declined your request to join." }` to `user:<userId>` room and `join-decision { approvalStatus: "REJECTED" }` to the player room.
- `DELETE /api/sessions/:sessionId/waiting-room/kick/:participantId` → approved participant removed from the room (`Participant.deleteOne`), emits `kicked { reason: "The admin removed you from this room." }` to `user:<userId>` room (when the participant has a userId) and to `player:<sessionId>:<participantId>`; → `{ message: "Participant removed" }`.

Socket (backend/sockets/gameSocket.js, additive):

- Maintain `const userSockets = new Map()` (userId → Set(socket.id)); on authenticated connection `socket.join("user:" + socket.user.sub)` and record mapping; new client-emit event `register-socket` with `{ userId }` does the same for sockets without a JWT (guests never need it, students use it when their token expired); `disconnect` cleans the mapping.
- New server emissions: `join-request` to host room payload `{ userId, displayName, avatarId, sessionId }` (extend the existing emission with userId/sessionId while keeping `_id`, `displayName`, `avatarId` so Host.jsx keeps working); `join-approved { sessionId, gamePin }`, `join-rejected { reason }`, `kicked { reason }` targeted at `user:<userId>`; kick/reject also emit to the player room so Play.jsx updates regardless of auth.

Frontend routing additions (App.jsx): `/admin/host-quiz` → `HostQuiz` (Protected admin), `/admin/groups` → `AdminGroups` (Protected admin). `/student` stays reachable but `StudentHome` redirects guests to `/join`.

Guest identity rule used everywhere: guest ⇔ `useAuth().user == null` after `loading` finishes AND `localStorage.getItem("quizcraft_token")` is absent.

# Steps

- [ ] 1. Add `backend/models/StudentGroup.js` — schema `{ name: String required trimmed unique-per-admin is fine as plain required, adminId: ObjectId ref User required index, memberIds: [ObjectId ref User] default [] }` with `{ timestamps: true }`, export default mongoose model "StudentGroup". Follow the file style of `backend/models/Quiz.js`.
      Files: backend/models/StudentGroup.js (new)
      Verify: `node --check backend/models/StudentGroup.js` from `d:\TSS\MERN-10\QuizCraft` exits 0.

- [ ] 2. Extend `backend/models/QuizSession.js` additively: `targetedStudentIds: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [] }`, `joinLimit: { type: Number, default: null }`, `joinMode: { type: String, enum: ["open","approval","targeted"], default: "open" }`, `pendingRequests: { type: [{ userId: ObjectId ref User, displayName: String, avatarId: Number default 0, participantId: ObjectId, requestedAt: Date default Date.now }], default: [] }`. Do not touch any existing field.
      Files: backend/models/QuizSession.js
      Verify: `node --check backend/models/QuizSession.js` exits 0.

- [ ] 3. Extend `backend/controllers/sessionController.js`:
      (a) new `createTargetedSession(req,res)` mirroring `createSession` (same `withSessionLock(\`quiz:${quizId}\`)` + pin retry loop) that additionally validates `joinMode` in the enum (default "open"), optional integer `joinLimit >= 1`, resolves optional `groupId` via `StudentGroup.findById` merging `memberIds` into a de-duplicated `targetedStudentIds` array (validate each id is an existing User), and creates the session with those fields; respond 201 `{ session }`; 404 "Quiz not found" / 400 with clear messages otherwise.
      (b) modify `joinSession` inside the lock per the contract above (targeted 403, room-full 403, open ⇒ APPROVED participant + `io.to(room(sessionId)).emit("player-approved", ...)` and host-room `player-joined` event, approval/targeted ⇒ keep PENDING + push `pendingRequests` entry + emit `join-request` with the extended payload). Import StudentGroup and keep the existing response body shape for successful joins (guest flow unchanged).
      Files: backend/controllers/sessionController.js
      Verify: `node --check backend/controllers/sessionController.js` exits 0.

- [ ] 4. Add waiting-room controller handlers in `backend/controllers/sessionController.js`: `waitingRoom(req,res)`, `approveStudent(req,res)`, `rejectStudent(req,res)`, `kickParticipant(req,res)` implementing the REST contract above (each wrapped so route-level `.catch(next)` applies; approve/reject/kick must only act while `session.status === "WAITING"` and must use `withSessionLock(sessionId, ...)`).
      Files: backend/controllers/sessionController.js
      Verify: `node --check backend/controllers/sessionController.js` exits 0.

- [ ] 5. Register routes. In `backend/routes/sessionRoutes.js` import the new handlers and add: `router.post("/host-targeted", requireAuth, allowRoles("admin"), (req,res,next)=>createTargetedSession(req,res).catch(next));` plus the four waiting-room routes (`GET /:sessionId/waiting-room`, `POST /:sessionId/waiting-room/approve/:userId`, `POST /:sessionId/waiting-room/reject/:userId`, `DELETE /:sessionId/waiting-room/kick/:participantId`) with the same admin guard. In `backend/routes/adminRoutes.js` import `StudentGroup` and add the four group routes (`GET /groups`, `POST /groups`, `PUT /groups/:id`, `DELETE /groups/:id`) as inline async handlers in the file's existing style, validating `name` (2–60 chars) and `memberIds` (array of existing User ids, role student preferred but not enforced) and returning member counts.
      Files: backend/routes/sessionRoutes.js, backend/routes/adminRoutes.js
      Verify: `node --check` both files exits 0; `backend/app.js` still mounts `/api/sessions` and `/api/admin` unchanged (no edit needed there — routes are additive inside the routers).

- [ ] 6. Extend `backend/sockets/gameSocket.js` additively: user-socket mapping (`userSockets` Map + `user:<id>` rooms) populated on authenticated connect and via a new `register-socket` handler, cleaned on disconnect; helper `emitToUser(io, userId, event, payload)`; in `teacher:host` ack also return `joinMode`, `joinLimit`, `gamePin` and `pendingRequests` from the session so hosts render limits; keep every existing event name and payload field intact.
      Files: backend/sockets/gameSocket.js
      Verify: `node --check backend/sockets/gameSocket.js` exits 0; backend still imports/starts (`node --check backend/server.js`).

- [ ] 7. Frontend guest-flow fixes. In `frontend/src/pages/StudentHome.jsx`: after `loading` is false, if `!user`, run `useNavigate()("/join", { replace: true })` inside `useEffect` and keep rendering current markup meanwhile; drop the guest-results branch (guests never see this page) but keep the `readGuestResults` import removal clean. In `frontend/src/pages/Home.jsx`: add the same guest redirect effect (guest ⇒ navigate `/join`); keep all existing links/markup exactly as-is (tests assert them). In `frontend/src/pages/Play.jsx`: on the COMPLETED panel render buttons based on auth — guest (`useAuth().user == null`) gets `Play again` and `Back to join` both linking `/join`; logged-in students keep `View your dashboard` → `/student`; also add socket listeners for `join-approved` (refetch/`player:join`), `join-rejected` and `kicked` that set the existing approval/connection-error UI and offer a `/join` link.
      Files: frontend/src/pages/StudentHome.jsx, frontend/src/pages/Home.jsx, frontend/src/pages/Play.jsx
      Verify: from `d:\TSS\MERN-10\QuizCraft\frontend` run `node --test tests/pageLayout.test.js tests/results.test.js tests/questionImport.test.js` — all pass (Home markup assertions still hold).

- [ ] 8. Create `frontend/src/pages/AdminGroups.jsx` (route `/admin/groups`): `Layout role="admin"` page in the AdminUsers.jsx pattern — group table (name, member count, Edit/Delete actions), create/edit form (name input + checkbox list of students from `GET /admin/users` filtered to role student, with Select All), calling `POST/PUT/DELETE /admin/groups` via the shared `api` service; `page-heading` + `panel table-panel` + `form-stack` classes only.
      Files: frontend/src/pages/AdminGroups.jsx (new)
      Verify: `npm run build` in `frontend` succeeds with the page imported by App.jsx (wire-up happens in step 10; run build after step 10, or temporarily import nothing and rely on step 10's build).

- [ ] 9. Create `frontend/src/pages/HostQuiz.jsx` (route `/admin/host-quiz`): three-panel layout using existing classes plus new ones appended to styles.css — LEFT: quiz `<select>` fed by `GET /api/quizzes`, join-mode radios (Open / Approval required / Targeted (invite only)), join-limit toggle + number input (min 1) or "No limit"; MIDDLE (visible for approval/targeted): search input filtering by name/email, "All Students" checkbox list from `GET /api/admin/users`, group pills from `GET /api/admin/groups` that check every group member, Select All over the filtered list, selected-count badge, selected-student chips with X remove; RIGHT/BOTTOM: "Start Hosting" posting `POST /api/sessions/host-targeted` then a pin display with copy button, then the WAITING ROOM: joined participant rows (Avatar + displayName + Remove button calling the kick endpoint), Pending Requests section with Accept/Reject (approval/targeted modes), join counter rendered `12 / 30 joined` when a limit exists else `12 joined`, and "Start Quiz" (disabled until ≥1 approved participant) navigating to `/host/:sessionId?pin=<gamePin>`. Real-time updates via `createSocket()` listening for `join-request` and `player-approved`/`request-decided` (same events Host.jsx uses), with an initial `GET /api/sessions/:id/waiting-room` fetch and refetch on each socket event.
      Files: frontend/src/pages/HostQuiz.jsx (new)
      Verify: covered by step 10/11 build + tests.

- [ ] 10. Wire routing and navigation. In `frontend/src/App.jsx`: import HostQuiz and AdminGroups, add `/admin/host-quiz` and `/admin/groups` as `Protected roles={["admin"]}` routes. In `frontend/src/components/Layout.jsx`: extend the admin sidebar links with `["/admin/host-quiz", "Host quiz", Radio]` and `["/admin/groups", "Groups", UsersRound]`. In `frontend/src/pages/Admin.jsx`: add a "Host a Quiz" action card/panel linking `/admin/host-quiz` next to the stats grid (Kahoot glass style), leaving existing overview content untouched.
      Files: frontend/src/App.jsx, frontend/src/components/Layout.jsx, frontend/src/pages/Admin.jsx
      Verify: from `frontend`, `node --test tests/pageLayout.test.js tests/results.test.js tests/questionImport.test.js` passes and `npm run build` succeeds.

- [ ] 11. Append CSS sections to `frontend/src/styles.css` (end of file, new selectors only): `.host-setup-grid` three-column responsive grid, `.mode-option` radio cards, `.limit-row`, `.student-picker` scroll list with `.student-row`/`.student-check`, `.group-pills .group-pill` (+ `.is-active`), `.selected-chips .chip` with `.chip-x`, `.count-badge`, `.waiting-room-list .wait-row`, `.copy-pin` button, reusing `--k-purple-1/2`, `--k-gold`, glass tokens and existing button classes. No existing rule may be modified or deleted.
      Files: frontend/src/styles.css
      Verify: `npm run build` in `frontend` succeeds; tests still pass.

# Verification (final gate)

1. From `d:\TSS\MERN-10\QuizCraft\frontend`: `node --test tests/pageLayout.test.js tests/results.test.js tests/questionImport.test.js` — all three suites pass.
2. From `d:\TSS\MERN-10\QuizCraft\frontend`: `npm run build` — completes with exit 0.
3. From `d:\TSS\MERN-10\QuizCraft`: `node --check` on every changed backend file — `backend/models/StudentGroup.js`, `backend/models/QuizSession.js`, `backend/controllers/sessionController.js`, `backend/routes/sessionRoutes.js`, `backend/routes/adminRoutes.js`, `backend/sockets/gameSocket.js` — each exits 0.
4. Confirm registrations: `backend/app.js` still mounts `/api/sessions` and `/api/admin`; `backend/routes/sessionRoutes.js` contains `/host-targeted` and `/waiting-room` routes; `backend/routes/adminRoutes.js` contains the `/groups` routes; `backend/sockets/gameSocket.js` contains `register-socket`, `join-approved`, `join-rejected`, `kicked`; `frontend/src/App.jsx` contains `/admin/host-quiz` and `/admin/groups` routes; `frontend/src/styles.css` retains all previously existing selectors (append-only diff).
5. Optional smoke (only if local Mongo + env are available): start backend (`npm run dev` in `backend`) and confirm it boots without errors; otherwise rely on `node --check` plus module-import sanity (`node -e "import('./backend/app.js').then(()=>console.log('ok'))"` from the repo root with env present).
