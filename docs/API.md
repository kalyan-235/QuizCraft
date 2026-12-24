# REST API

- POST `/api/auth/register` — register a student
- POST `/api/auth/login` — login
- GET `/api/auth/me` — current authenticated user
- GET `/api/quizzes` — admin lists quizzes
- POST `/api/quizzes` — admin creates quiz
- GET `/api/quizzes/:id` — admin retrieves quiz
- PUT `/api/quizzes/:id` — admin updates quiz
- DELETE `/api/quizzes/:id` — admin deletes quiz if it has no sessions
- POST `/api/sessions` — admin creates a PIN room
- POST `/api/sessions/host-targeted` — admin creates a room; `questionAdvanceMode` may be `automatic` (default) or `manual`
- POST `/api/sessions/join` — student/guest requests to join a waiting room by PIN, with optional integer `avatarId` from 0 to 23 (default 0). An optional student bearer token links the participant to the account; invalid tokens are rejected.
- GET `/api/sessions/my/results` — authenticated student's completed-session count and up to 50 recent results
- GET `/api/sessions/:id` — admin session details
- GET `/api/sessions/:sessionId/results` — admin results
- GET `/api/admin/overview` — admin statistics including completed-session count and up to 20 recent saved results
- GET `/api/admin/users` — admin user list
- PATCH `/api/admin/users/:id/status` — admin activates/deactivates user

## Socket.IO events
`GET /api/health` reports `features.manualQuestionAdvance` when the backend supports manual rooms. The host setup checks this before creating a manual room.

The `teacher:` event names are retained for protocol compatibility, but require an admin account.
- `teacher:host`
- `player:join`
- `join-request`
- `teacher:decide`
- `request-decided`
- `join-decision`
- `player-approved`
- `teacher:start`
- `teacher:next`
- `quiz-started`
- `new-question`
- `player:answer`
- `answer-received`
- `question-ended`
- `leaderboard-update`
- `quiz-completed`

`player:answer` includes `questionIndex` and `selectedIndex`. Its acknowledgement does not disclose correctness or points. After the question timer expires, `question-ended` publishes `index`, `total`, `options`, four option `counts`, `correctIndex`, and `revealEndsAt`, without individual player results. A separate `leaderboard-update` contains each player's avatar, cumulative `totalScore` and `pointsEarned` for the question. A reconnecting player receives their own selected option; during a question the scoreboard contains only totals from completed questions. Automatic rooms advance after five seconds. In manual rooms `revealEndsAt` is null, and an admin sends `teacher:next` with `sessionId` and the revealed `questionIndex` to advance or finish. `teacher:auto-advance` remains unsupported.

`quiz-completed` sends the leaderboard followed by metadata with `completedAt` (milliseconds since epoch); a completed `player:join` snapshot also includes `completedAt`.

Quiz create/update accepts a top-level `timeLimit` in seconds (integer 5–120), applied to every question. If omitted, the first question's time is used, or 20 seconds for a new quiz. Updates return 409 while a session is active. Each room uses its creation-time question snapshot; existing sessions without a snapshot are preserved before an edit.
