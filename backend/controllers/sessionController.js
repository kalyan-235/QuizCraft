import mongoose from "mongoose";
import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import Participant from "../models/Participant.js";
import Result from "../models/Result.js";
import StudentGroup from "../models/StudentGroup.js";
import User from "../models/User.js";
import { getLeaderboard } from "../services/leaderboard.js";
import { withSessionLock, emitJoinRequest, emitPlayerApproved, emitJoinApproved, emitJoinRejected, emitKicked } from "../sockets/gameSocket.js";

const JOIN_MODES = ["open", "approval", "targeted"];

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

export async function createTargetedSession(req, res) {
  if (!req.body.quizId) return res.status(400).json({ message: "Choose a quiz to host" });
  const questionAdvanceMode = req.body.questionAdvanceMode === undefined ? "automatic" : req.body.questionAdvanceMode;
  if (!["automatic", "manual"].includes(questionAdvanceMode)) return res.status(400).json({ message: "Choose a valid question advance mode" });
  const joinMode = JOIN_MODES.includes(req.body.joinMode) ? req.body.joinMode : "open";
  let joinLimit = null;
  if (req.body.joinLimit !== undefined && req.body.joinLimit !== null) {
    joinLimit = Number(req.body.joinLimit);
    if (!Number.isInteger(joinLimit) || joinLimit < 1) return res.status(400).json({ message: "Join limit must be a whole number of 1 or more" });
    if (joinLimit > 500) return res.status(400).json({ message: "Join limit cannot exceed 500 students" });
  }
  const candidateIds = new Set();
  if (Array.isArray(req.body.targetedStudentIds)) req.body.targetedStudentIds.forEach(id => candidateIds.add(String(id)));
  const groupIds = [...new Set([
    ...(Array.isArray(req.body.groupIds) ? req.body.groupIds : []),
    ...(req.body.groupId ? [req.body.groupId] : [])
  ])];
  for (const groupId of groupIds) {
    const group = await StudentGroup.findById(groupId);
    if (!group) return res.status(404).json({ message: "Group not found" });
    (group.memberIds || []).forEach(id => candidateIds.add(String(id)));
  }
  const validIds = [...candidateIds].filter(id => mongoose.isValidObjectId(id));
  const existingIds = validIds.length
    ? (await User.find({ _id: { $in: validIds } }).select("_id").lean()).map(user => user._id.toString())
    : [];
  if (existingIds.length !== validIds.length) return res.status(400).json({ message: "One of the selected students no longer exists" });
  if (joinMode === "targeted" && !existingIds.length) return res.status(400).json({ message: "Choose at least one student" });
  return withSessionLock(`quiz:${req.body.quizId}`, async () => {
    const quiz = await Quiz.findById(req.body.quizId);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    let gamePin, session;
    for (let i = 0; i < 10; i++) {
      gamePin = makePin();
      try {
        session = await QuizSession.create({
          quizId: quiz._id, quizSnapshot: { title: quiz.title, questions: quiz.toObject().questions },
          teacherId: req.user._id, gamePin, joinMode, joinLimit, questionAdvanceMode,
          targetedStudentIds: joinMode === "targeted" ? existingIds : []
        });
        break;
      } catch (e) { if (e.code !== 11000) throw e; }
    }
    if (!session) return res.status(503).json({ message: "Could not allocate a room PIN. Try again." });
    // Notify targeted students via socket so their dashboard shows the invitation
    if (joinMode === "targeted" && existingIds.length) {
      const io = req.app.get("io");
      if (io) {
        const quizTitle = session.quizSnapshot?.title || quiz.title;
        for (const userId of existingIds) {
          io.to(`user:${userId}`).emit("quiz-invitation", {
            sessionId: session._id,
            gamePin: session.gamePin,
            quizTitle,
            joinMode,
            joinLimit: session.joinLimit ?? null,
          });
        }
      }
    }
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
    const io = req.app.get("io");
    const mode = session.joinMode || "open";
    if (mode === "targeted" && (!req.user || !session.targetedStudentIds.map(String).includes(String(req.user._id)))) {
      return res.status(403).json({ message: "You are not invited to this quiz" });
    }
    if (session.joinLimit && await Participant.countDocuments({ sessionId: session._id, approvalStatus: { $nin: ["PENDING", "REJECTED"] } }) >= session.joinLimit) {
      return res.status(403).json({ message: "Room is full" });
    }
    const approvalStatus = mode === "open" ? "APPROVED" : "PENDING";
    const participant = await Participant.create({ sessionId: session._id, displayName: cleanName, avatarId, approvalStatus, userId: req.user?.role === "student" ? req.user._id : null });
    if (approvalStatus === "APPROVED") {
      emitPlayerApproved(io, session._id, { _id: participant._id, displayName: participant.displayName, avatarId: participant.avatarId });
      emitJoinRequest(io, session._id, { _id: participant._id, displayName: participant.displayName, avatarId: participant.avatarId, approvalStatus: "APPROVED", sessionId: session._id });
    } else {
      session.pendingRequests.push({ userId: req.user?._id || null, displayName: cleanName, avatarId, participantId: participant._id, requestedAt: new Date() });
      await session.save();
      emitJoinRequest(io, session._id, { _id: participant._id, userId: req.user?._id || null, displayName: participant.displayName, avatarId: participant.avatarId, sessionId: session._id });
    }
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

export async function getMyInvitations(req, res) {
  // Find WAITING sessions where this student is in targetedStudentIds
  // and they haven't joined yet (no approved participant record)
  const userId = req.user._id;
  const invitedSessions = await QuizSession.find({
    joinMode: "targeted",
    status: "WAITING",
    targetedStudentIds: userId,
  }).select("_id gamePin quizSnapshot joinLimit createdAt").lean();

  // Filter out sessions where this student already joined
  const sessionIds = invitedSessions.map(s => s._id);
  const alreadyJoined = await Participant.find({
    sessionId: { $in: sessionIds },
    userId,
    approvalStatus: { $nin: ["REJECTED"] },
  }).select("sessionId").lean();
  const joinedSessionIds = new Set(alreadyJoined.map(p => p.sessionId.toString()));

  const invitations = invitedSessions
    .filter(s => !joinedSessionIds.has(s._id.toString()))
    .map(s => ({
      sessionId: s._id,
      gamePin: s.gamePin,
      quizTitle: s.quizSnapshot?.title || "Quiz",
      joinLimit: s.joinLimit ?? null,
      createdAt: s.createdAt,
    }));

  res.json({ invitations });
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

export async function waitingRoom(req, res) {
  const session = await QuizSession.findById(req.params.sessionId);
  if (!session) return res.status(404).json({ message: "Session not found" });
  const participants = await Participant.find({ sessionId: session._id, approvalStatus: { $nin: ["PENDING", "REJECTED"] } }).select("displayName avatarId userId joinedAt");
  res.json({
    session: { _id: session._id, gamePin: session.gamePin, joinMode: session.joinMode || "open", joinLimit: session.joinLimit ?? null },
    participants,
    pendingRequests: session.pendingRequests || []
  });
}

export async function approveStudent(req, res) {
  return withSessionLock(req.params.sessionId, async () => {
    const session = await QuizSession.findOne({ _id: req.params.sessionId, status: "WAITING" });
    if (!session) return res.status(404).json({ message: "Session not found" });
    const entry = (session.pendingRequests || []).find(request => String(request.participantId) === String(req.params.userId) || String(request.userId) === String(req.params.userId));
    if (!entry) return res.status(404).json({ message: "Request is no longer pending" });
    const participant = await Participant.findOneAndUpdate(
      { _id: entry.participantId, sessionId: session._id, approvalStatus: "PENDING" },
      { approvalStatus: "APPROVED" },
      { new: true }
    ).select("displayName avatarId totalScore approvalStatus");
    if (!participant) {
      session.pendingRequests = session.pendingRequests.filter(request => String(request._id) !== String(entry._id));
      await session.save();
      return res.status(404).json({ message: "Request is no longer pending" });
    }
    session.pendingRequests = session.pendingRequests.filter(request => String(request._id) !== String(entry._id));
    await session.save();
    const io = req.app.get("io");
    emitJoinApproved(io, entry.userId, { sessionId: session._id, gamePin: session.gamePin });
    io.to(`player:${session._id}:${participant._id}`).emit("join-decision", { approvalStatus: "APPROVED" });
    emitPlayerApproved(io, session._id, { _id: participant._id, displayName: participant.displayName, avatarId: participant.avatarId ?? 0 });
    io.to(`host:${session._id}`).emit("request-decided", { participant, approvalStatus: "APPROVED" });
    res.json({ message: "Student approved" });
  });
}

export async function rejectStudent(req, res) {
  return withSessionLock(req.params.sessionId, async () => {
    const session = await QuizSession.findOne({ _id: req.params.sessionId, status: "WAITING" });
    if (!session) return res.status(404).json({ message: "Session not found" });
    const entry = (session.pendingRequests || []).find(request => String(request.participantId) === String(req.params.userId) || String(request.userId) === String(req.params.userId));
    if (!entry) return res.status(404).json({ message: "Request is no longer pending" });
    const participant = await Participant.findOneAndUpdate(
      { _id: entry.participantId, sessionId: session._id, approvalStatus: "PENDING" },
      { approvalStatus: "REJECTED" },
      { new: true }
    ).select("displayName avatarId totalScore approvalStatus");
    session.pendingRequests = session.pendingRequests.filter(request => String(request._id) !== String(entry._id));
    await session.save();
    const io = req.app.get("io");
    emitJoinRejected(io, entry.userId, { reason: "Host rejected your request" });
    io.to(`player:${session._id}:${entry.participantId}`).emit("join-decision", { approvalStatus: "REJECTED" });
    io.to(`host:${session._id}`).emit("request-decided", { participant: participant || { _id: entry.participantId }, approvalStatus: "REJECTED" });
    res.json({ message: "Student rejected" });
  });
}

export async function kickParticipant(req, res) {
  return withSessionLock(req.params.sessionId, async () => {
    const session = await QuizSession.findOne({ _id: req.params.sessionId, status: "WAITING" });
    if (!session) return res.status(404).json({ message: "Session not found" });
    const participant = await Participant.findOne({ _id: req.params.participantId, sessionId: session._id });
    if (!participant) return res.status(404).json({ message: "Participant not found" });
    await Participant.deleteOne({ _id: participant._id });
    session.pendingRequests = (session.pendingRequests || []).filter(request => String(request.participantId) !== String(participant._id));
    await session.save();
    const io = req.app.get("io");
    const reason = "You were removed by the host";
    if (participant.userId) emitKicked(io, participant.userId, { reason });
    io.to(`player:${session._id}:${participant._id}`).emit("kicked", { reason });
    io.to(`host:${session._id}`).emit("player-removed", { participantId: participant._id });
    res.json({ message: "Participant removed" });
  });
}

export async function endSession(req, res) {
  return withSessionLock(req.params.sessionId, async () => {
    const session = await QuizSession.findOne({ _id: req.params.sessionId, status: "WAITING" });
    if (!session) return res.status(404).json({ message: "Session not found" });
    session.status = "COMPLETED";
    session.endedAt = new Date();
    session.pendingRequests = [];
    await session.save();
    const io = req.app.get("io");
    io.to(`session:${session._id}`).emit("session-error", { message: "The host ended this room." });
    io.to(`host:${session._id}`).emit("session-error", { message: "The host ended this room." });
    res.json({ message: "Room ended" });
  });
}

