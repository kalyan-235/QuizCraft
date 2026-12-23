# QuizCraft — Real-Time Multi-Player Classroom Quiz Host

A MERN-stack classroom quiz application with role-based dashboards, PIN-based rooms, Socket.IO live gameplay, server-side answer evaluation, timers, and leaderboards.

## Roles
- **Admin:** seeded from environment variables; platform overview and user management.
- **Teacher:** self-registration, quiz creation/editing/deletion, host sessions, view results.
- **Student:** optional account registration/login or guest join using a Game PIN.

## Technology
React + Vite, React Router, Axios, Node.js, Express, MongoDB/Mongoose, JWT, bcryptjs, Socket.IO.

## Prerequisites
- Node.js 20+
- MongoDB local service or MongoDB Atlas
- npm

## Setup
1. Copy `backend/.env.example` to `backend/.env` and configure MongoDB/JWT/admin credentials.
2. Copy `frontend/.env.example` to `frontend/.env`.
3. Install and run backend:
   ```powershell
   cd backend
   npm install
   npm run seed:admin
   npm run dev
   ```
4. In a second terminal, install and run frontend:
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
5. Open http://localhost:5173.

Backend API: http://localhost:5000/api/health

## First admin
Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`, then run `npm run seed:admin`. Admin registration is intentionally not public.

## Live quiz flow
Teacher creates a quiz → teacher hosts it → server creates a six-digit PIN → students join → teacher starts → server broadcasts each question → students submit answers → server validates and scores → leaderboard broadcasts → teacher advances or finishes.

## Question formats
Each question supports text, an optional image URL, or both. Every question has four options. The UI always renders:
- A: red
- B: blue
- C: yellow
- D: green

The correct answer is stored server-side and is never included in the student question payload.

## Notes / MVP boundaries
- This is a runnable MVP foundation, not a production-hardened high-availability deployment.
- The authoritative timer runs on the server process. For multiple backend instances, use a shared timer/session store and Socket.IO Redis adapter.
- Guest players receive a temporary signed token. Registered student accounts can retain quiz history.
- For image uploads, use a trusted image host and store its URL; direct file upload integration can be added later.
- Use HTTPS, secure cookie/token storage, rate limiting, audit logging, and stronger abuse controls before public production deployment.
