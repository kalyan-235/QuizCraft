import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import Participant from "../models/Participant.js";
import Result from "../models/Result.js";
import { getLeaderboard } from "../services/leaderboard.js";
import { withSessionLock } from "../sockets/gameSocket.js";

function makePin() { return String(Math.floor(100000 + Math.random() * 900000)); }

export async function createSession(req, res) {
  return withSessionLock(`quiz:${req.body.quizId}`, async () => {
    const quiz = await Quiz.findById(req.body.quizId);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    let gamePin, session;
    for (let i = 0; i < 10; i++) {
      gamePin = makePin();
      try {
        session = await QuizSession.create({ quizId: quiz._id, quizSnapshot: { title: quiz.title, questions: quiz.toObject().questions }, teacherId: req.user._id, gamePin });
        break;
      } catch (e) { if (e.code !== 11000) throw e; }
    }
    if (!session) return res.status(503).json({ message: "Could not allocate a room PIN. Try again." });
    res.status(201).json({ session });
  });
}

export async function joinSession(req, res) {
  const { gamePin, displayName, avatarId = 0 } = req.body;
  if (!/^\d{6}$/.test(String(gamePin || "")) || typeof displayName !== "string" || !displayName.trim()) return res.status(400).json({ message: "Enter a six-digit PIN and display name" });
  if (!Number.isInteger(avatarId) || avatarId < 0 || avatarId > 23) return res.status(400).json({ message: "Choose a valid avatar" });
  const found = await QuizSession.findOne({ gamePin: String(gamePin), status: "WAITING" });
  if (!found) return res.status(404).json({ message: "Room not found or no longer accepting players" });
  await withSessionLock(found._id, async () => {
    const session = await QuizSession.findOne({ _id: found._id, status: "WAITING" });
    if (!session) return res.status(404).json({ message: "Room not found or no longer accepting players" });
    const cleanName = displayName.trim().slice(0, 40);
    const duplicate = await Participant.findOne({ sessionId: session._id, displayName: cleanName, approvalStatus: { $ne: "REJECTED" } });
    if (duplicate) return res.status(409).json({ message: "That display name is already taken in this room" });
    const participant = await Participant.create({ sessionId: session._id, displayName: cleanName, avatarId, approvalStatus: "PENDING", userId: req.user?.role === "student" ? req.user._id : null });
    req.app.get("io").to(`host:${session._id}`).emit("join-request", { _id: participant._id, displayName: participant.displayName, avatarId: participant.avatarId });
    return res.status(201).json({ sessionId: session._id, gamePin: session.gamePin, quizTitle: session.quizSnapshot?.title, participantId: participant._id, displayName: participant.displayName, avatarId: participant.avatarId, accountId: participant.userId });
  });
}

export async function sessionDetails(req, res) {
  const session = await QuizSession.findById(req.params.id).populate("quizId", "title description questions");
  if (!session) return res.status(404).json({ message: "Session not found" });
  res.json({ session, participantCount: await Participant.countDocuments({ sessionId: session._id }) });
}

export async function getResults(req, res) {
  const session = await QuizSession.findById(req.params.sessionId);
  if (!session) return res.status(404).json({ message: "Session not found" });
  const result = await Result.findOne({ sessionId: session._id });
  res.json({ result, leaderboard: result?.leaderboard || await getLeaderboard(session._id) });
}

export async function getMyResults(req, res) {
  const participants = await Participant.find({ userId: req.user._id, approvalStatus: "APPROVED" }).sort({ joinedAt: -1 }).lean();
  const bySession = new Map();
  for (const participant of participants) {
    const key = participant.sessionId.toString();
    if (!bySession.has(key)) bySession.set(key, participant);
  }
  const filter = { _id: { $in: [...bySession.keys()] }, status: "COMPLETED" };
  const [total, sessions] = await Promise.all([
    QuizSession.countDocuments(filter),
    QuizSession.find(filter).sort({ endedAt: -1 }).limit(50).populate("quizId", "title").lean()
  ]);
  const saved = await Result.find({ sessionId: { $in: sessions.map(session => session._id) } }).lean();
  const resultsBySession = new Map(saved.map(result => [result.sessionId.toString(), result]));
  const results = sessions.map(session => {
    const participant = bySession.get(session._id.toString());
    const result = resultsBySession.get(session._id.toString());
    const entry = result?.leaderboard.find(row => row.participantId?.toString() === participant._id.toString());
    return { sessionId: session._id, title: session.quizSnapshot?.title || session.quizId?.title || "Unavailable quiz", completedAt: session.endedAt, score: entry?.totalScore ?? participant.totalScore, rank: entry?.rank ?? null };
  });
  res.json({ total, results });
}
