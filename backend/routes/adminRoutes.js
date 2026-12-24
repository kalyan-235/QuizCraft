import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import Result from "../models/Result.js";
import StudentGroup from "../models/StudentGroup.js";
import { requireAuth, allowRoles } from "../middleware/auth.js";
const router = Router();
router.use(requireAuth, allowRoles("admin"));
router.get("/overview", async (req, res, next) => {
 try {
  const [students, quizzes, sessions, activeSessions, completedSessions, recentResults] = await Promise.all([
    User.countDocuments({ role: "student" }),
    Quiz.countDocuments(), QuizSession.countDocuments(), QuizSession.countDocuments({ status: "ACTIVE" }),
    QuizSession.countDocuments({ status: "COMPLETED" }),
    Result.find().sort({ completedAt: -1 }).limit(20).populate("quizId", "title").lean()
  ]);
  res.json({ stats: { students, quizzes, sessions, activeSessions, completedSessions }, recentResults: recentResults.map(result => ({ sessionId: result.sessionId, title: result.quizId?.title || "Unavailable quiz", completedAt: result.completedAt, players: result.leaderboard.length, winner: result.leaderboard[0]?.displayName || null })) });
 } catch (error) { next(error); }
});
router.get("/users", async (req, res) => {
  const users = await User.find().select("-password").sort({ createdAt: -1 }).limit(200);
  res.json({ users });
});
router.patch("/users/:id/status", async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user || user.role === "admin") return res.status(404).json({ message: "User not found or protected" });
  user.isActive = Boolean(req.body.isActive);
  await user.save();
  res.json({ user });
});
async function parseGroupPayload(body) {
  const payload = {};
  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (name.length < 2 || name.length > 80) throw Object.assign(new Error("Group name must be 2 to 80 characters"), { status: 400 });
    payload.name = name;
  }
  if (body.memberIds !== undefined) {
    if (!Array.isArray(body.memberIds) || !body.memberIds.length) throw Object.assign(new Error("Choose at least one student"), { status: 400 });
    const uniqueIds = [...new Set(body.memberIds.map(id => String(id)))];
    if (uniqueIds.some(id => !mongoose.isValidObjectId(id))) throw Object.assign(new Error("One of the selected students is invalid"), { status: 400 });
    const existing = await User.countDocuments({ _id: { $in: uniqueIds } });
    if (existing !== uniqueIds.length) throw Object.assign(new Error("One of the selected students no longer exists"), { status: 400 });
    payload.memberIds = uniqueIds;
  }
  return payload;
}
function groupPayloadError(error) {
  if (error.name === "CastError") return { status: 404, message: "Group not found" };
  return { status: error.status || 500, message: error.status ? error.message : "Could not save the group" };
}
router.get("/groups", async (req, res, next) => {
 try {
  const groups = await StudentGroup.find({ adminId: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ groups: groups.map(group => ({ ...group, memberCount: group.memberIds?.length || 0 })) });
 } catch (error) { next(error); }
});
router.post("/groups", async (req, res, next) => {
 try {
  const payload = await parseGroupPayload(req.body);
  if (!payload.name) throw Object.assign(new Error("Group name must be 2 to 80 characters"), { status: 400 });
  if (!payload.memberIds) throw Object.assign(new Error("Choose at least one student"), { status: 400 });
  const duplicate = await StudentGroup.findOne({ adminId: req.user._id, name: payload.name });
  if (duplicate) return res.status(409).json({ message: "You already have a group with that name" });
  const group = await StudentGroup.create({ name: payload.name, adminId: req.user._id, memberIds: payload.memberIds });
  res.status(201).json({ group });
 } catch (error) { const { status, message } = groupPayloadError(error); return res.status(status).json({ message }); }
});
router.put("/groups/:id", async (req, res, next) => {
 try {
  const group = await StudentGroup.findOne({ _id: req.params.id, adminId: req.user._id });
  if (!group) return res.status(404).json({ message: "Group not found" });
  const payload = await parseGroupPayload(req.body);
  if (payload.name && payload.name !== group.name) {
    const duplicate = await StudentGroup.findOne({ adminId: req.user._id, name: payload.name, _id: { $ne: group._id } });
    if (duplicate) return res.status(409).json({ message: "You already have a group with that name" });
  }
  if (payload.name) group.name = payload.name;
  if (payload.memberIds) group.memberIds = payload.memberIds;
  await group.save();
  res.json({ group });
 } catch (error) { const { status, message } = groupPayloadError(error); return res.status(status).json({ message }); }
});
router.delete("/groups/:id", async (req, res, next) => {
 try {
  const group = await StudentGroup.findOne({ _id: req.params.id, adminId: req.user._id });
  if (!group) return res.status(404).json({ message: "Group not found" });
  await StudentGroup.deleteOne({ _id: group._id });
  res.json({ message: "Group deleted" });
 } catch (error) { const { status, message } = groupPayloadError(error); return res.status(status).json({ message }); }
});
export default router;
