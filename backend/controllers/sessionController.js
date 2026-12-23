import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import Participant from "../models/Participant.js";
import Result from "../models/Result.js";
import { getLeaderboard } from "../services/leaderboard.js";
import { withSessionLock } from "../sockets/gameSocket.js";

function makePin() { return String(Math.floor(100000 + Math.random() * 900000)); }

export async function createSession(req, res) {
  const quiz = await Quiz.findOne({ _id: req.body.quizId, teacherId: req.user._id });
  if (!quiz) return res.status(404).json({ message: "Quiz not found" });
  let gamePin, session;
  for (let i = 0; i < 10; i++) {
    gamePin = makePin();
    try { session = await QuizSession.create({ quizId: quiz._id, teacherId: req.user._id, gamePin }); break; }
    catch (e) { if (e.code !== 11000) throw e; }
  }
  if (!session) return res.status(503).json({ message: "Could not allocate a room PIN. Try again." });
  res.status(201).json({ session });
}

export async function joinSession(req, res) {
  const { gamePin, displayName } = req.body;
  if (!/^\d{6}$/.test(String(gamePin || "")) || typeof displayName !== "string" || !displayName.trim()) return res.status(400).json({ message: "Enter a six-digit PIN and display name" });
  const found = await QuizSession.findOne({ gamePin: String(gamePin), status: "WAITING" });
  if (!found) return res.status(404).json({ message: "Room not found or no longer accepting players" });
  await withSessionLock(found._id, async () => {
    const session = await QuizSession.findOne({ _id: found._id, status: "WAITING" });
    if (!session) return res.status(404).json({ message: "Room not found or no longer accepting players" });
    const cleanName = displayName.trim().slice(0, 40);
    const duplicate = await Participant.findOne({ sessionId: session._id, displayName: cleanName, approvalStatus: { $ne: "REJECTED" } });
    if (duplicate) return res.status(409).json({ message: "That display name is already taken in this room" });
    const participant = await Participant.create({ sessionId: session._id, displayName: cleanName, approvalStatus: "PENDING", userId: req.user?.role === "student" ? req.user._id : null });
    req.app.get("io").to(`host:${session._id}`).emit("join-request", { _id: participant._id, displayName: participant.displayName });
    return res.status(201).json({ sessionId: session._id, gamePin: session.gamePin, participantId: participant._id, displayName: participant.displayName });
  });
}

export async function sessionDetails(req, res) {
  const session = await QuizSession.findById(req.params.id).populate("quizId", "title description questions");
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (req.user.role !== "admin" && session.teacherId.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not allowed" });
  res.json({ session, participantCount: await Participant.countDocuments({ sessionId: session._id }) });
}

export async function getResults(req, res) {
  const session = await QuizSession.findById(req.params.sessionId);
  if (!session) return res.status(404).json({ message: "Session not found" });
  if (req.user.role !== "admin" && session.teacherId.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not allowed" });
  const result = await Result.findOne({ sessionId: session._id });
  res.json({ result, leaderboard: result?.leaderboard || await getLeaderboard(session._id) });
}
