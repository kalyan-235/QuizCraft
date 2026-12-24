import jwt from "jsonwebtoken";
import QuizSession from "../models/QuizSession.js";
import Quiz from "../models/Quiz.js";
import Participant from "../models/Participant.js";
import Answer from "../models/Answer.js";
import Result from "../models/Result.js";
import User from "../models/User.js";
import { getLeaderboard } from "../services/leaderboard.js";

const timers = new Map();
const locks = new Map();
const userSockets = new Map();
const socketUsers = new Map();
const room = id => `session:${id}`;
const hostRoom = id => `host:${id}`;
const playerRoom = (sessionId, participantId) => `player:${sessionId}:${participantId}`;
const userRoom = userId => `user:${userId}`;
function trackUserSocket(socket, userId) {
  if (!userId) return;
  socket.join(userRoom(userId));
  socketUsers.set(socket.id, String(userId));
  const sockets = userSockets.get(String(userId)) || new Set();
  sockets.add(socket.id);
  userSockets.set(String(userId), sockets);
}
function forgetUserSocket(socket) {
  const userId = socketUsers.get(socket.id);
  socketUsers.delete(socket.id);
  if (!userId) return;
  const sockets = userSockets.get(userId);
  if (!sockets) return;
  sockets.delete(socket.id);
  if (!sockets.size) userSockets.delete(userId);
}
export function emitToUser(io, userId, event, payload) {
  if (!userId) return;
  io.to(userRoom(userId)).emit(event, payload);
}
export function emitJoinRequest(io, sessionId, payload) {
  io.to(hostRoom(sessionId)).emit("join-request", payload);
}
export function emitPlayerApproved(io, sessionId, payload) {
  io.to(room(sessionId)).emit("player-approved", payload);
}
export function emitJoinApproved(io, userId, payload) {
  emitToUser(io, userId, "join-approved", payload);
}
export function emitJoinRejected(io, userId, payload) {
  emitToUser(io, userId, "join-rejected", payload);
}
export function emitKicked(io, userId, payload) {
  emitToUser(io, userId, "kicked", payload);
}
const sessionQuiz = session => session.quizSnapshot || Quiz.findById(session.quizId);
const REVEAL_DURATION_MS = 5000;

function publicQuestion(q, index, total) {
  return { index, total, text: q.text, imageUrl: q.imageUrl || "", options: q.options, timeLimit: q.timeLimit, points: q.points };
}
export async function withSessionLock(sessionId, action) {
  const key = sessionId.toString();
  const previous = locks.get(key) || Promise.resolve();
  const current = previous.catch(() => {}).then(action);
  locks.set(key, current);
  try { return await current; }
  finally { if (locks.get(key) === current) locks.delete(key); }
}
async function approvedPlayers(sessionId) {
  return Participant.find({ sessionId, approvalStatus: { $nin: ["PENDING", "REJECTED"] } }).select("displayName avatarId");
}
async function questionLeaderboard(sessionId, index) {
  const [rows, answers] = await Promise.all([
    getLeaderboard(sessionId),
    Answer.find({ sessionId, questionIndex: index })
  ]);
  const points = new Map(answers.map(answer => [answer.participantId.toString(), answer.score]));
  return rows.map(row => ({ ...row, pointsEarned: points.get(row.participantId) ?? 0 }));
}
async function questionResults(session, quiz, index) {
  const answers = await Answer.find({ sessionId: session._id, questionIndex: index });
  const counts = [0, 0, 0, 0];
  for (const answer of answers) counts[answer.selectedIndex]++;
  return {
    index,
    total: quiz.questions.length,
    correctIndex: quiz.questions[index].correctIndex,
    options: quiz.questions[index].options,
    counts,
    revealEndsAt: session.revealEndsAt ? new Date(session.revealEndsAt).getTime() : null
  };
}
async function sessionSnapshot(session, participantId) {
  const snapshot = { status: session.status, questionAdvanceMode: session.questionAdvanceMode || "automatic", question: null, results: null };
  if (session.currentQuestionIndex < 0) return snapshot;
  const quiz = await sessionQuiz(session);
  if (session.status === "ACTIVE") {
    const q = quiz.questions[session.currentQuestionIndex];
    snapshot.question = { ...publicQuestion(q, session.currentQuestionIndex, quiz.questions.length), endsAt: new Date(session.questionEndsAt).getTime() };
    if (participantId) {
      const answer = await Answer.findOne({ sessionId: session._id, participantId, questionIndex: session.currentQuestionIndex });
      snapshot.selectedIndex = answer?.selectedIndex ?? null;
    }
  }
  if (session.status === "ACTIVE" && session.lastRevealedQuestionIndex === session.currentQuestionIndex) {
    snapshot.results = await questionResults(session, quiz, session.currentQuestionIndex);
    snapshot.leaderboard = await questionLeaderboard(session._id, session.currentQuestionIndex);
  } else if (session.status === "ACTIVE" && session.leaderboardSnapshot) {
    snapshot.leaderboard = session.leaderboardSnapshot;
  }
  if (session.status === "COMPLETED") {
    snapshot.leaderboard = await getLeaderboard(session._id);
    snapshot.completedAt = session.endedAt?.getTime();
  }
  return snapshot;
}
function scheduleQuestion(io, session) {
  const key = session._id.toString();
  if (timers.has(key)) clearTimeout(timers.get(key));
  const index = session.currentQuestionIndex;
  const delay = Math.max(0, new Date(session.questionEndsAt).getTime() - Date.now());
  timers.set(key, setTimeout(() => {
    timers.delete(key);
    withSessionLock(key, () => endQuestion(io, key, index)).catch(e => {
      console.error("Could not end question:", e);
      io.to(room(key)).emit("session-error", { message: "Could not finish the question. Please contact the host." });
    });
  }, delay));
}
function scheduleReveal(io, session) {
  const key = session._id.toString();
  if (timers.has(key)) clearTimeout(timers.get(key));
  const index = session.currentQuestionIndex;
  const delay = Math.max(0, new Date(session.revealEndsAt).getTime() - Date.now());
  timers.set(key, setTimeout(() => {
    timers.delete(key);
    withSessionLock(key, async () => {
      const current = await QuizSession.findById(key);
      if (!current || current.status !== "ACTIVE" || current.questionAdvanceMode === "manual" || current.currentQuestionIndex !== index || current.lastRevealedQuestionIndex !== index) return;
      if (Date.now() < new Date(current.revealEndsAt).getTime()) return scheduleReveal(io, current);
      await startQuestion(io, current, await sessionQuiz(current), index + 1);
    }).catch(e => {
      console.error("Could not advance quiz:", e);
      io.to(room(key)).emit("session-error", { message: "Could not advance the quiz. Please contact the host." });
    });
  }, delay));
}
async function endQuestion(io, sessionId, index) {
  const session = await QuizSession.findById(sessionId);
  if (!session || session.status !== "ACTIVE" || session.currentQuestionIndex !== index || session.lastRevealedQuestionIndex >= index) return;
  if (Date.now() < new Date(session.questionEndsAt).getTime()) { scheduleQuestion(io, session); return; }
  const quiz = await sessionQuiz(session);
  const [results, leaderboard] = await Promise.all([
    questionResults(session, quiz, index),
    questionLeaderboard(sessionId, index)
  ]);
  session.leaderboardSnapshot = leaderboard.map(({ pointsEarned, ...row }) => row);
  session.lastRevealedQuestionIndex = index;
  // Persist the phase before broadcasting, then give viewers the full reveal interval.
  session.revealEndsAt = session.questionAdvanceMode === "manual" ? undefined : new Date(Date.now() + REVEAL_DURATION_MS);
  await session.save();
  if (session.questionAdvanceMode !== "manual") session.revealEndsAt = new Date(Date.now() + REVEAL_DURATION_MS);
  results.revealEndsAt = session.revealEndsAt ? session.revealEndsAt.getTime() : null;
  io.to(room(sessionId)).emit("question-ended", results);
  if (session.questionAdvanceMode !== "manual") {
    scheduleReveal(io, session);
    await session.save();
  }
  io.to(room(sessionId)).emit("leaderboard-update", leaderboard);
}
async function startQuestion(io, session, quiz, index) {
  if (index >= quiz.questions.length) return finishQuiz(io, session);
  session.currentQuestionIndex = index;
  session.revealEndsAt = undefined;
  session.questionStartedAt = new Date();
  session.questionEndsAt = new Date(session.questionStartedAt.getTime() + quiz.questions[index].timeLimit * 1000);
  await session.save();
  const q = quiz.questions[index];
  io.to(room(session._id)).emit("new-question", { ...publicQuestion(q, index, quiz.questions.length), endsAt: session.questionEndsAt.getTime() });
  scheduleQuestion(io, session);
}
async function finishQuiz(io, session) {
  if (session.status === "COMPLETED") return;
  const key = session._id.toString();
  if (timers.has(key)) clearTimeout(timers.get(key));
  timers.delete(key);
  session.status = "COMPLETED";
  session.endedAt = new Date();
  await session.save();
  const leaderboard = await getLeaderboard(session._id);
  await Result.findOneAndUpdate({ sessionId: session._id }, {
    sessionId: session._id, quizId: session.quizId, teacherId: session.teacherId, leaderboard, completedAt: new Date()
  }, { upsert: true, new: true });
  io.to(room(session._id)).emit("quiz-completed", leaderboard, { completedAt: session.endedAt.getTime() });
}

export async function restoreGameTimers(io) {
  const sessions = await QuizSession.find({ status: "ACTIVE", currentQuestionIndex: { $gte: 0 } });
  for (const session of sessions) {
    if (session.lastRevealedQuestionIndex >= session.currentQuestionIndex) {
      if (session.questionAdvanceMode === "manual") continue;
      if (!session.revealEndsAt) {
        session.revealEndsAt = new Date(Date.now() + REVEAL_DURATION_MS);
        await session.save();
      }
      scheduleReveal(io, session);
      continue;
    }
    if (!session.questionEndsAt) {
      const quiz = await sessionQuiz(session);
      const question = quiz?.questions[session.currentQuestionIndex];
      if (!question) { console.error("Cannot restore quiz timer for session", session._id); continue; }
      session.questionStartedAt = session.updatedAt;
      session.questionEndsAt = new Date(session.questionStartedAt.getTime() + question.timeLimit * 1000);
      await session.save();
    }
    scheduleQuestion(io, session);
  }
}
async function socketAuth(socket, next) {
  const token = socket.handshake.auth?.token;
  if (!token) return next();
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch { next(new Error("Invalid token")); }
  if (!payload) return;
  try {
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive || user.role === "teacher") return next(new Error("Account unavailable"));
    socket.user = { sub: user._id.toString(), role: user.role };
    next();
  } catch (e) {
    console.error("Could not authenticate socket:", e);
    next(new Error("Could not authenticate"));
  }
}

export function registerGameSocket(io) {
  io.use(socketAuth);
  io.on("connection", socket => {
    if (socket.user?.sub) trackUserSocket(socket, socket.user.sub);
    socket.on("register-socket", ({ userId } = {}) => { trackUserSocket(socket, userId); });
    socket.on("teacher:host", async ({ sessionId }, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "admin") return ack({ ok: false, message: "Admin login required" });
        const session = await QuizSession.findById(sessionId);
        if (!session) return ack({ ok: false, message: "Not allowed" });
        socket.join(room(sessionId));
        socket.join(hostRoom(sessionId));
        await withSessionLock(sessionId, async () => {
          const current = await QuizSession.findById(sessionId);
          const participants = await Participant.find({ sessionId }).select("displayName avatarId totalScore approvalStatus");
          ack({
            ok: true, ...await sessionSnapshot(current), players: participants.filter(p => p.approvalStatus === "APPROVED"), requests: participants.filter(p => p.approvalStatus === "PENDING"),
            gamePin: current?.gamePin, joinMode: current?.joinMode || "open", joinLimit: current?.joinLimit ?? null, pendingRequests: current?.pendingRequests || []
          });
        });
      } catch (e) { console.error("Could not host room:", e); ack({ ok: false, message: "Could not host room" }); }
    });

    socket.on("player:join", async ({ sessionId, participantId }, ack = () => {}) => {
      try {
        socket.join(playerRoom(sessionId, participantId));
        await withSessionLock(sessionId, async () => {
          const participant = await Participant.findOne({ _id: participantId, sessionId });
          const session = await QuizSession.findById(sessionId);
          if (!participant || !session) return ack({ ok: false, message: "Invalid participant or session" });
          if (participant.approvalStatus === "REJECTED") return ack({ ok: true, approvalStatus: "REJECTED" });
          if (participant.approvalStatus === "PENDING") {
            if (session.status !== "WAITING") return ack({ ok: false, message: "This room is no longer accepting players" });
            return ack({ ok: true, approvalStatus: "PENDING" });
          }
          socket.data.player = { sessionId: sessionId.toString(), participantId: participantId.toString() };
          socket.join(room(sessionId));
          ack({ ok: true, approvalStatus: "APPROVED", ...await sessionSnapshot(session, participantId), players: await approvedPlayers(sessionId) });
        });
      } catch (e) { console.error("Could not join room:", e); ack({ ok: false, message: "Could not join room" }); }
    });

    socket.on("teacher:decide", async ({ sessionId, participantId, approve }, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "admin") return ack({ ok: false, message: "Admin login required" });
        if (typeof approve !== "boolean") return ack({ ok: false, message: "Invalid decision" });
        await withSessionLock(sessionId, async () => {
          const session = await QuizSession.findOne({ _id: sessionId, status: "WAITING" });
          if (!session) return ack({ ok: false, message: "Room is not accepting requests" });
          const approvalStatus = approve ? "APPROVED" : "REJECTED";
          const participant = await Participant.findOneAndUpdate(
            { _id: participantId, sessionId, approvalStatus: "PENDING" },
            { approvalStatus },
            { new: true }
          ).select("displayName avatarId totalScore approvalStatus userId");
          if (!participant) return ack({ ok: false, message: "Request is no longer pending" });
          session.pendingRequests = (session.pendingRequests || []).filter(request => String(request.participantId) !== String(participantId));
          await session.save();
          io.to(hostRoom(sessionId)).emit("request-decided", { participant, approvalStatus });
          if (approve) io.to(room(sessionId)).emit("player-approved", { _id: participant._id, displayName: participant.displayName, avatarId: participant.avatarId ?? 0 });
          io.to(playerRoom(sessionId, participantId)).emit("join-decision", { approvalStatus });
          if (participant.userId) {
            if (approve) emitJoinApproved(io, participant.userId, { sessionId: session._id, gamePin: session.gamePin });
            else emitJoinRejected(io, participant.userId, { reason: "Host rejected your request" });
          }
          ack({ ok: true });
        });
      } catch (e) { console.error("Could not decide join request:", e); ack({ ok: false, message: "Could not decide join request" }); }
    });

    socket.on("teacher:start", async ({ sessionId }, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "admin") return ack({ ok: false, message: "Admin login required" });
        await withSessionLock(sessionId, async () => {
          const waiting = await QuizSession.findOne({ _id: sessionId, status: "WAITING" });
          if (!waiting) return ack({ ok: false, message: "Session cannot be started" });
          await withSessionLock(`quiz:${waiting.quizId}`, async () => {
            const session = await QuizSession.findOne({ _id: sessionId, status: "WAITING" });
            if (!session) return ack({ ok: false, message: "Session cannot be started" });
            if (await Participant.exists({ sessionId, approvalStatus: "PENDING" })) return ack({ ok: false, message: "Accept or decline pending requests before starting" });
            const quiz = await sessionQuiz(session);
            session.status = "ACTIVE"; session.startedAt = new Date();
            await session.save();
            io.to(room(sessionId)).emit("quiz-started");
            await startQuestion(io, session, quiz, 0);
            ack({ ok: true });
          });
        });
      } catch (e) { console.error("Could not start quiz:", e); ack({ ok: false, message: "Could not start quiz" }); }
    });

    socket.on("player:answer", async ({ selectedIndex, questionIndex }, ack = () => {}) => {
      try {
        const p = socket.data.player;
        if (!p || !Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) return ack({ ok: false, message: "Invalid answer" });
        const submittedAt = Date.now();
        await withSessionLock(p.sessionId, async () => {
          const session = await QuizSession.findById(p.sessionId);
          if (!session || session.status !== "ACTIVE" || session.currentQuestionIndex !== questionIndex) return ack({ ok: false, message: "Question is not active" });
          if (submittedAt < new Date(session.questionStartedAt).getTime()) return ack({ ok: false, message: "Question is not active" });
          const quiz = await sessionQuiz(session);
          const q = quiz.questions[session.currentQuestionIndex];
          const remainingMs = Math.max(0, new Date(session.questionEndsAt).getTime() - submittedAt);
          if (remainingMs <= 0 || session.lastRevealedQuestionIndex >= questionIndex) return ack({ ok: false, message: "Time is up" });
          const existing = await Answer.findOne({ sessionId: session._id, participantId: p.participantId, questionIndex });
          if (existing) return ack({ ok: false, message: "Answer already submitted" });
          const elapsedMs = Math.max(0, q.timeLimit * 1000 - remainingMs);
          const isCorrect = selectedIndex === q.correctIndex;
          const score = isCorrect ? Math.round(q.points * (0.5 + 0.5 * remainingMs / (q.timeLimit * 1000))) : 0;
          await Answer.create({ sessionId: session._id, participantId: p.participantId, questionIndex, selectedIndex, isCorrect, responseMs: elapsedMs, score });
          await Participant.findByIdAndUpdate(p.participantId, { $inc: { totalScore: score } });
          ack({ ok: true });
          io.to(room(p.sessionId)).emit("answer-received", { displayName: (await Participant.findById(p.participantId).select("displayName")).displayName });
        });
      } catch (e) {
        if (e.code === 11000) return ack({ ok: false, message: "Answer already submitted" });
        console.error("Could not submit answer:", e);
        ack({ ok: false, message: "Could not submit answer" });
      }
    });

    socket.on("teacher:auto-advance", (_data, ack = () => {}) => {
      ack({ ok: false, message: "Question advance mode is selected when creating the room" });
    });
    socket.on("teacher:next", async ({ sessionId, questionIndex } = {}, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "admin") return ack({ ok: false, message: "Admin login required" });
        if (!sessionId || !Number.isInteger(questionIndex) || questionIndex < 0) return ack({ ok: false, message: "Invalid question" });
        await withSessionLock(sessionId, async () => {
          const session = await QuizSession.findById(sessionId);
          if (!session || session.status !== "ACTIVE" || session.questionAdvanceMode !== "manual" ||
              session.currentQuestionIndex !== questionIndex || session.lastRevealedQuestionIndex !== questionIndex) {
            return ack({ ok: false, message: "Cannot advance this question" });
          }
          await startQuestion(io, session, await sessionQuiz(session), questionIndex + 1);
          ack({ ok: true });
        });
      } catch (e) { console.error("Could not advance quiz:", e); ack({ ok: false, message: "Could not advance quiz" }); }
    });

    socket.on("disconnect", () => { forgetUserSocket(socket); });
  });
}
