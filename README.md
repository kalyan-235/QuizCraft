# QuizCraft — Real-Time Multi-Player Classroom Quiz Host

A MERN-stack classroom quiz application with role-based dashboards, PIN-based rooms, Socket.IO live gameplay, server-side answer evaluation, timers, and leaderboards.

## Roles
- **Admin:** seeded from environment variables; manages users, creates and edits quizzes, hosts sessions, approves players, and views results.
- **Student:** optional account registration/login or guest join using a Game PIN.

Existing teacher accounts and quizzes remain in the database, but teacher login and hosting are disabled. Admins can manage and host the existing quizzes.
Legacy `teacherId` database fields and `teacher:` Socket.IO event names remain for existing records and client compatibility; they do not enable a teacher role.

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

The frontend environment files currently point to the deployed Render API and Socket.IO server. Restart Vite after changing `frontend/.env`; to use a local backend instead, set `VITE_API_URL=http://localhost:5000/api` and `VITE_SOCKET_URL=http://localhost:5000`.

For Vercel, use `frontend` as the root directory. The checked-in `frontend/.env.production` sets both Render endpoints for production builds; Vercel environment variables with the same names can override them. Set the Render backend's `CLIENT_URL` to a comma-separated list of exact frontend origins, for example `https://quiz-craft-liard.vercel.app,http://localhost:5173`, and restart/redeploy the backend. Both API requests and Socket.IO use this origin allowlist. Deployment-specific Vercel URLs are separate origins and must be added explicitly if needed. The frontend `vercel.json` enables direct links and refreshes on app routes.

## First admin
Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in `backend/.env`, then run `npm run seed:admin`. Admin registration is intentionally not public.

## Live quiz flow
Admin creates a quiz and sets one time limit per question → admin chooses automatic or host-controlled question advancement, hosts it and shares the six-digit PIN → students pick one of 24 avatars and request to join → admin accepts or declines requests and starts the quiz → during each question students see their own previous score and the closest player with a higher score → an anonymous option-count graph, personal result and everyone's cumulative scores appear → the next question starts automatically after five seconds, or when the host clicks Next question → a podium celebrates the winner. In host-controlled mode, the host clicks Finish quiz after the final question's results.

Manual rooms require the latest backend as well as the latest frontend. If the frontend uses the deployed Render API during local development, deploy the backend changes to Render before creating a manual room.

Admins can edit a quiz and add, change, or remove questions from **Quizzes → Edit**. The chosen time applies to every question. Existing rooms keep the questions and times they had when the room was created; editing is unavailable while a session for that quiz is active. Quizzes with sessions cannot be deleted.

Admins can also import questions in the quiz builder. Download the CSV template and upload one or more `.csv` or `.xlsx` files, or choose a folder containing those files (folder selection depends on browser support). Each Excel sheet needs the same header: `Question`, `Option A`, `Option B`, `Option C`, `Option D`, `Correct Answer`, with optional `Image URL` and `Points`. Enter A, B, C, or D for the correct answer; points default to 1000. Files must be at most 5 MB each. Import appends to existing questions and rejects the whole selection if any file or row is invalid. The same quiz-wide time applies to imported questions.

In Excel, enter an option beginning with `=` as text by prefixing an apostrophe: for example, type `'==` to store the answer `==` instead of a formula.

The admin overview shows completed sessions and recent leaderboards. A signed-in student's dashboard shows completed games joined while signed in; older guest or unlinked games cannot be recovered as account history. Guest results are stored only in the current browser on the current device (up to 50) when the final screen is reached or reconnected; clearing browser data removes them.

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
- Guests join without an account. Registered student accounts retain results for games joined while signed in.
- For image uploads, use a trusted image host and store its URL; direct file upload integration can be added later.
- Use HTTPS, secure cookie/token storage, rate limiting, audit logging, and stronger abuse controls before public production deployment.
