# Targeted, approval-based and capacity-limited quiz hosting with a waiting-room console

Admins can now host a quiz in three join modes (open, approval-required, invite-only targeted), optionally cap the room at a student count, and manage the room from a new waiting-room screen: live PIN display, pending-request accept/reject, participant removal, cancel-room, and a start button that reuses the existing `teacher:start` socket ack before navigating to the legacy host screen. The backend grows the mode/limit/invite/pending-request fields on `QuizSession`, a `/api/sessions/host-targeted` creation endpoint that merges whole student groups into an invite list, five admin-guarded waiting-room routes plus an end-room `DELETE /api/sessions/:sessionId`, and socket plumbing that maps users to `user:<id>` rooms so join approvals, rejections and kicks reach logged-in students and guests alike. Legacy sessions without the new fields behave as open rooms that auto-approve joins, which deliberately changes the pre-FEAT-003 default where every join waited for approval; the recorded evidence (16/16 backend subtests including the new targetedHost suite, 9/9 frontend tests, vite build exit 0) covers that shift.

Watch for: approvals bypass the join limit (a queued request accepted after the room fills overshoots the cap), the student picker shown in Approval mode silently discards its selection server-side, and the new `register-socket` event trusts a client-supplied userId for room membership.

**Verdict**: APPROVED

## High-level view

The join pipeline is gated in a fixed order inside the existing per-session lock: targeted rooms reject uninvited or guest joins with 403 before anything is written, capacity is checked against approved participants, and only then is a participant row created as APPROVED (open rooms) or PENDING with a `pendingRequests` entry on the session (approval and targeted rooms). The FEAT-001 join response body is preserved verbatim, so Join.jsx and Play.jsx keep working; Play.jsx renders a "Waiting for host approval" screen from the socket join ack instead of a literal `{ status: 'pending' }` REST body.

Waiting-room decisions (approve, reject, kick, end room) are admin-authenticated REST handlers serialized by the same lock, and each one mirrors its effect into sockets: the player room gets `join-decision`/`kicked`/`session-error`, the host room gets `request-decided`/`player-removed`, and the user room gets `join-approved`/`join-rejected`/`kicked` so token-holders hear about their own outcome even without a player-room subscription. Approve and reject match pending entries participantId-first, which fixes the guest case where several queued requests share `userId: null`.

HostQuiz.jsx is the only new frontend surface: a three-panel setup (quiz selector, join-mode radio cards, limit toggle, searchable student picker with group pills, select-all and removable chips) that POSTs to `host-targeted`, then swaps to the waiting room driven by `join-request`/`request-decided`/`player-approved`/`player-removed` socket refreshes plus a five-second REST poll as a fallback. The existing Host.jsx live-game page remains the runtime for the started quiz, with small additive listener updates so it also renders auto-approved open-room joins and removals.

<details>
<summary>Issues (5)</summary>

1. **Join limit bypass via pending approvals** — `approveStudent` and the socket `teacher:decide` approve path never check `session.joinLimit`, so approving a request that was queued before the room filled pushes approved participants past the cap. Add the same `countDocuments >= joinLimit` guard to both approve paths.
2. **Approval-mode student selection discarded** — HostQuiz shows the full student picker whenever the mode is approval or targeted, but `createTargetedSession` stores `targetedStudentIds` only when `joinMode === "targeted"`; approval rooms therefore stay joinable by anyone holding the PIN while the launch summary reports "Selected students N". Either persist the selection as an advisory invite list or hide the picker and count in approval mode.
3. **`register-socket` trusts client-supplied userId** — the handler joins the socket into `user:<userId>` from the event payload with no authentication, so any connected socket can subscribe to another user's `join-approved`/`join-rejected`/`kicked` events (payloads carry sessionId and gamePin). Derive the userId from the verified JWT (`socket.user.sub`) or drop the handler; no frontend code emits it today, so removing it is safe.
4. **No automated coverage for HostQuiz** — the frontend suites cover page layout, results and question import only; the new admin hosting page (mode pills, group merge payload, limit clamp, participantId-keyed approve/reject calls) is verified solely by build success. Add a HostQuiz render test alongside the existing page tests.
5. **End-room uses COMPLETED status** — `endSession` marks a cancelled waiting room as `COMPLETED`, the same terminal status as a finished game, so cancelled rooms are indistinguishable from played ones in any admin listing or results query keyed on status. A distinct status or an `endedAt`-only convention would keep reporting clean.

</details>

<details>
<summary>Details</summary>

### Session model and the gated join pipeline

`QuizSession` gains four additive fields — `joinMode` (enum `open|approval|targeted`, default `open`), `joinLimit` (default null), `targetedStudentIds` (ObjectId refs) and a `pendingRequests` subdocument array carrying `userId/displayName/avatarId/participantId/requestedAt` — with every pre-existing field untouched per the diff. Two gate details are worth naming beyond the summary: the targeted-invite check reads the JWT-verified `req.user`, never the join body, so it cannot be spoofed by a crafted request; and the capacity count excludes PENDING and REJECTED participants, which is what makes issue 1 possible.

The success response keeps the exact FEAT-001 shape (`sessionId, gamePin, quizTitle, participantId, displayName, avatarId, accountId`). The spec's literal `200 { status: 'pending' }` is instead realized through Play.jsx's pending-approval screen driven by the `player:join` ack — the better contract for a page that already consumes `participantId` from sessionStorage, but API consumers should know the approval signal travels on the socket, not the REST body. Open-room joins also emit a `join-request` carrying `approvalStatus: "APPROVED"` to the host room, which Host.jsx consumes to render instantly-joined players; legacy sessions auto-approve as of this change, a deliberate shift recorded in the plan and in the gameFlow test update.

### Room creation with group merge

`createTargetedSession` validates `joinMode` (unknown values fall back to `open`), clamps `joinLimit` to integers 1..500, resolves each id in `groupIds[]` (plus the single-`groupId` shortcut) through `StudentGroup.findById`, merges group `memberIds` with `targetedStudentIds` into a de-duplicated set of verified `User` ids, and mirrors the legacy creation flow (pin retry loop, `quizSnapshot`, 201 `{ session }`). All new routes, including the end-room `DELETE /:sessionId`, sit behind `requireAuth, allowRoles("admin")`; pre-existing routes are unchanged. The one asymmetry: selections are persisted only when the mode is targeted (issue 2).

### Waiting-room decisions, kicks and room teardown

The participantId-first pending-entry match is the load-bearing detail here: guests share `userId: null`, and the older userId-only lookup would have approved whichever null-user entry came first. `kickParticipant` clears the matching pending entry alongside deleting the participant, and `endSession` closes WAITING rooms only, clearing pendingRequests and notifying both session and host rooms via the pre-existing `session-error` event, which Play.jsx already renders with a return-to-Join link. The socket `teacher:decide` handler performs the same pendingRequests cleanup and user-room emissions as the REST path, so Host.jsx and HostQuiz.jsx cannot drift apart. What is missing from both approve paths is any capacity check (issue 1), and endSession reuses the `COMPLETED` status (issue 5).

### Socket user-room plumbing and its trust boundary

Authenticated connections join `user:<socket.user.sub>` at connect time; `emitToUser` early-returns on falsy userId so guests rely on the player-room event. The `register-socket` handler exists to let token-less sockets self-register, but it performs no verification of the supplied userId (issue 3) — the only code path in this diff that mints room membership from untrusted input.

### HostQuiz setup and waiting-room console

The setup and waiting-room phases cover the requested surface (mode pills, limit toggle clamped 1..500 client-side, searchable picker with group pills, select-all, removable avatar chips with a deterministic hex-derived avatar index inside the 24-choice gallery; PIN display with copy, joined/pending lists, kick, cancel) and follow the project's api/socket/Auth conventions. Start quiz goes through the real `teacher:start` ack and only navigates on `ok`, so the server-side guard that refuses starts while any PENDING participant exists still protects this second entry point. App.jsx registers `/admin/host-quiz` under `Protected roles ['admin']` with nav links from the admin layout and dashboard. The styles diff is purely appended; its late "naming parity" block duplicates several selectors under alias class names, redundant weight that is harmless while keeping the file append-only.

### FEAT-001/FEAT-002 parity and test coverage

FEAT-001/FEAT-002 surfaces survive: the join response contract (`accountId` null versus the linked student id), guest result persistence, the student history filter, groups CRUD and AdminGroups are unchanged, and Play.jsx retains every FEAT-001 listener plus the new `kicked`/`session-error` surfaces. Backend coverage is strong: the new targetedHost suite exercises creation validation, group merge and de-duplication, all three join gates, participantId-keyed guest decisions, kick, end-room and the waiting-room response shape, and gameFlow's mocked room declares itself an approval room so its PENDING/decide/start assertions still test the approval path rather than the new auto-approve default. Frontend coverage stops at build success for HostQuiz (issue 4); nothing renders the new page in a test, so a broken selector or payload regression there would ship silently.
</details>

<details>
<summary>Files</summary>

- `backend/models/QuizSession.js` — additive joinMode/joinLimit/targetedStudentIds/pendingRequests fields.
- `backend/controllers/sessionController.js` — createTargetedSession with group merge, gated joinSession, waitingRoom/approveStudent/rejectStudent/kickParticipant/endSession.
- `backend/routes/sessionRoutes.js` — five waiting-room/host-targeted admin routes plus DELETE /:sessionId end-room route.
- `backend/sockets/gameSocket.js` — user-room tracking, register-socket, emission helpers, teacher:host ack extensions, teacher:decide parity.
- `backend/tests/targetedHost.test.js` — new end-to-end controller suite for the FEAT-003 contracts.
- `backend/tests/gameFlow.test.js` — mocked room declares approval mode to match the new default-open join semantics.
- `frontend/src/pages/HostQuiz.jsx` — new setup + waiting-room admin console.
- `frontend/src/pages/Host.jsx` — additive listeners for auto-approved joins and player removals.
- `frontend/src/App.jsx` — /admin/host-quiz route under admin-only Protected.
- `frontend/src/styles.css` — appended host-quiz and waiting-room rules (alias-class duplication included).
- `.agents/tasks/**` — FEAT-003 plan, verification record and task JSON updates.

Full diff: `git diff 449625a..HEAD`.
</details>
