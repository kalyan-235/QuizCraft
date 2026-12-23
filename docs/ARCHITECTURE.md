# Architecture

React/Vite client communicates with Express REST endpoints through Axios. Socket.IO provides bidirectional events for room membership, question delivery, answer submission, and leaderboard updates. Express controllers handle authentication, quiz CRUD, room creation and result retrieval. Socket handlers validate the session and participant and calculate scores on the server. Mongoose persists users, quizzes, sessions, participants, answers and results in MongoDB.

## Security boundaries
- Passwords are bcrypt-hashed.
- JWT-protected endpoints verify identity and role.
- Quiz ownership is checked on read/update/delete/host.
- Public registration cannot create admin users.
- Student question payloads omit correctIndex.
- Answer submissions are validated and scored on the server.
- Unique compound index prevents duplicate answer records for a participant/question/session.
