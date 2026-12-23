import jwt from "jsonwebtoken";
import QuizSession from "../models/QuizSession.js";
import Quiz from "../models/Quiz.js";
import Participant from "../models/Participant.js";
import Answer from "../models/Answer.js";
import Result from "../models/Result.js";
import { getLeaderboard } from "../services/leaderboard.js";

const timers = new Map();
const locks = new Map();
const room = id => `session:${id}`;
const hostRoom = id => `host:${id}`;
const playerRoom = (sessionId, participantId) => `player:${sessionId}:${participantId}`;

function publicQuestion(q, index, total) {
  return { index, total, text: q.text, imageUrl: q.imageUrl || "", options: q.options, timeLimit: q.timeLimit, points: q.points };
}
async function emitLeaderboard(io, sessionId) {
  io.to(room(sessionId)).emit("leaderboard-update", await getLeaderboard(sessionId));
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
  return Participant.find({ sessionId, approvalStatus: { $nin: ["PENDING", "REJECTED"] } }).select("displayName");
}
async function questionResults(session, quiz, index) {
  const players = await approvedPlayers(session._id);
  const answers = await Answer.find({ sessionId: session._id, questionIndex: index });
  const byParticipant = new Map(answers.map(answer => [answer.participantId.toString(), answer]));
  return {
    index,
    correctIndex: quiz.questions[index].correctIndex,
    answers: players.map(player => {
      const answer = byParticipant.get(player._id.toString());
      return { participantId: player._id, displayName: player.displayName, result: answer ? (answer.isCorrect ? "CORRECT" : "WRONG") : "NO_ANSWER", score: answer?.score || 0 };
    })
  };
}
async function sessionSnapshot(session, participantId) {
  const snapshot = { status: session.status, autoAdvance: session.autoAdvance, question: null, results: null };
  if (session.currentQuestionIndex < 0) return snapshot;
  const quiz = await Quiz.findById(session.quizId);
  if (session.status === "ACTIVE") {
    const q = quiz.questions[session.currentQuestionIndex];
    snapshot.question = { ...publicQuestion(q, session.currentQuestionIndex, quiz.questions.length), endsAt: new Date(session.questionEndsAt).getTime() };
    if (participantId) {
      const answer = await Answer.findOne({ sessionId: session._id, participantId, questionIndex: session.currentQuestionIndex });
      snapshot.selectedIndex = answer?.selectedIndex ?? null;
    }
  }
  if (session.lastRevealedQuestionIndex >= 0) snapshot.results = await questionResults(session, quiz, session.lastRevealedQuestionIndex);
  if (session.status === "COMPLETED") snapshot.leaderboard = await getLeaderboard(session._id);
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
async function endQuestion(io, sessionId, index) {
  const session = await QuizSession.findById(sessionId);
  if (!session || session.status !== "ACTIVE" || session.currentQuestionIndex !== index || session.lastRevealedQuestionIndex >= index) return;
  if (Date.now() < new Date(session.questionEndsAt).getTime()) { scheduleQuestion(io, session); return; }
  const quiz = await Quiz.findById(session.quizId);
  const results = await questionResults(session, quiz, index);
  session.lastRevealedQuestionIndex = index;
  await session.save();
  io.to(room(sessionId)).emit("question-ended", results);
  await emitLeaderboard(io, sessionId);
  if (session.autoAdvance) await startQuestion(io, session, quiz, index + 1);
}
async function startQuestion(io, session, quiz, index) {
  if (index >= quiz.questions.length) return finishQuiz(io, session);
  session.currentQuestionIndex = index;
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
  io.to(room(session._id)).emit("quiz-completed", leaderboard);
}

export async function restoreGameTimers(io) {
  const sessions = await QuizSession.find({ status: "ACTIVE", currentQuestionIndex: { $gte: 0 } });
  for (const session of sessions) {
    if (session.lastRevealedQuestionIndex >= session.currentQuestionIndex) {
      if (session.autoAdvance) {
        const quiz = await Quiz.findById(session.quizId);
        await startQuestion(io, session, quiz, session.currentQuestionIndex + 1);
      }
      continue;
    }
    if (!session.questionEndsAt) {
      const quiz = await Quiz.findById(session.quizId);
      const question = quiz?.questions[session.currentQuestionIndex];
      if (!question) { console.error("Cannot restore quiz timer for session", session._id); continue; }
      session.questionStartedAt = session.updatedAt;
      session.questionEndsAt = new Date(session.questionStartedAt.getTime() + question.timeLimit * 1000);
      await session.save();
    }
    scheduleQuestion(io, session);
  }
}
function socketAuth(socket, next) {
  try {
    const token = socket.handshake.auth?.token;
    if (token) socket.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch { next(new Error("Invalid token")); }
}

export function registerGameSocket(io) {
  io.use(socketAuth);
  io.on("connection", socket => {
    socket.on("teacher:host", async ({ sessionId }, ack = () => {}) => {
      try {
        if (!socket.user) return ack({ ok: false, message: "Teacher login required" });
        const session = await QuizSession.findById(sessionId);
        if (!session || session.teacherId.toString() !== socket.user.sub || socket.user.role !== "teacher") return ack({ ok: false, message: "Not allowed" });
        socket.join(room(sessionId));
        socket.join(hostRoom(sessionId));
        await withSessionLock(sessionId, async () => {
          const current = await QuizSession.findById(sessionId);
          const participants = await Participant.find({ sessionId }).select("displayName totalScore approvalStatus");
          ack({ ok: true, ...await sessionSnapshot(current), players: participants.filter(p => p.approvalStatus === "APPROVED"), requests: participants.filter(p => p.approvalStatus === "PENDING") });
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
        if (!socket.user || socket.user.role !== "teacher") return ack({ ok: false, message: "Teacher login required" });
        if (typeof approve !== "boolean") return ack({ ok: false, message: "Invalid decision" });
        await withSessionLock(sessionId, async () => {
          const session = await QuizSession.findOne({ _id: sessionId, teacherId: socket.user.sub, status: "WAITING" });
          if (!session) return ack({ ok: false, message: "Room is not accepting requests" });
          const approvalStatus = approve ? "APPROVED" : "REJECTED";
          const participant = await Participant.findOneAndUpdate(
            { _id: participantId, sessionId, approvalStatus: "PENDING" },
            { approvalStatus },
            { new: true }
          ).select("displayName totalScore approvalStatus");
          if (!participant) return ack({ ok: false, message: "Request is no longer pending" });
          io.to(hostRoom(sessionId)).emit("request-decided", { participant, approvalStatus });
          if (approve) io.to(room(sessionId)).emit("player-approved", { _id: participant._id, displayName: participant.displayName });
          io.to(playerRoom(sessionId, participantId)).emit("join-decision", { approvalStatus });
          ack({ ok: true });
        });
      } catch (e) { console.error("Could not decide join request:", e); ack({ ok: false, message: "Could not decide join request" }); }
    });

    socket.on("teacher:start", async ({ sessionId }, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "teacher") return ack({ ok: false, message: "Teacher login required" });
        await withSessionLock(sessionId, async () => {
          const session = await QuizSession.findOne({ _id: sessionId, teacherId: socket.user.sub, status: "WAITING" });
          if (!session) return ack({ ok: false, message: "Session cannot be started" });
          if (await Participant.exists({ sessionId, approvalStatus: "PENDING" })) return ack({ ok: false, message: "Accept or decline pending requests before starting" });
          const quiz = await Quiz.findById(session.quizId);
          session.status = "ACTIVE"; session.startedAt = new Date();
          await session.save();
          io.to(room(sessionId)).emit("quiz-started");
          await startQuestion(io, session, quiz, 0);
          ack({ ok: true });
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
          const quiz = await Quiz.findById(session.quizId);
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

    socket.on("teacher:auto-advance", async ({ sessionId, enabled }, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "teacher") return ack({ ok: false, message: "Teacher login required" });
        if (typeof enabled !== "boolean") return ack({ ok: false, message: "Invalid setting" });
        await withSessionLock(sessionId, async () => {
          const session = await QuizSession.findOne({ _id: sessionId, teacherId: socket.user.sub, status: { $in: ["WAITING", "ACTIVE"] } });
          if (!session) return ack({ ok: false, message: "Session not available" });
          session.autoAdvance = enabled;
          await session.save();
          io.to(room(sessionId)).emit("auto-advance-changed", { enabled });
          if (enabled && session.status === "ACTIVE" && session.lastRevealedQuestionIndex >= session.currentQuestionIndex) {
            const quiz = await Quiz.findById(session.quizId);
            await startQuestion(io, session, quiz, session.currentQuestionIndex + 1);
          }
          ack({ ok: true });
        });
      } catch (e) { console.error("Could not update auto-next:", e); ack({ ok: false, message: "Could not update auto-next" }); }
    });

    socket.on("teacher:next", async ({ sessionId, questionIndex }, ack = () => {}) => {
      try {
        if (!socket.user || socket.user.role !== "teacher") return ack({ ok: false, message: "Teacher login required" });
        await withSessionLock(sessionId, async () => {
          const session = await QuizSession.findOne({ _id: sessionId, teacherId: socket.user.sub, status: "ACTIVE" });
          if (!session || session.currentQuestionIndex !== questionIndex) return ack({ ok: false, message: "Question is no longer active" });
          if (session.lastRevealedQuestionIndex < questionIndex) return ack({ ok: false, message: "Wait until the question timer ends" });
          const quiz = await Quiz.findById(session.quizId);
          await startQuestion(io, session, quiz, questionIndex + 1);
          ack({ ok: true });
        });
      } catch (e) { console.error("Could not advance question:", e); ack({ ok: false, message: "Could not advance question" }); }
    });

    socket.on("disconnect", () => {});
  });
}
