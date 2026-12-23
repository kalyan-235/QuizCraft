# REST API

- POST `/api/auth/register` — register teacher/student
- POST `/api/auth/login` — login
- GET `/api/auth/me` — current authenticated user
- GET `/api/quizzes` — teacher's quizzes / admin list
- POST `/api/quizzes` — teacher creates quiz
- GET `/api/quizzes/:id` — quiz details for owner/admin
- PUT `/api/quizzes/:id` — update own quiz
- DELETE `/api/quizzes/:id` — delete own quiz
- POST `/api/sessions` — teacher creates a PIN room
- POST `/api/sessions/join` — student/guest requests to join a waiting room by PIN
- GET `/api/sessions/:id` — teacher/admin session details
- GET `/api/sessions/:sessionId/results` — teacher/admin results
- GET `/api/admin/overview` — admin statistics
- GET `/api/admin/users` — admin user list
- PATCH `/api/admin/users/:id/status` — admin activates/deactivates user

## Socket.IO events
- `teacher:host`
- `player:join`
- `join-request`
- `teacher:decide`
- `request-decided`
- `join-decision`
- `player-approved`
- `teacher:start`
- `teacher:auto-advance`
- `quiz-started`
- `new-question`
- `player:answer`
- `answer-received`
- `question-ended`
- `leaderboard-update`
- `teacher:next`
- `quiz-completed`

`player:answer` includes `questionIndex` and `selectedIndex`. Its acknowledgement does not disclose correctness or points. `question-ended` publishes the correct option and each accepted player's result only after the question timer expires. `teacher:next` includes `questionIndex` and is accepted only after the current timer ends.
