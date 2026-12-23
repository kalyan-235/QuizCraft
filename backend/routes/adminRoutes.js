import { Router } from "express";
import User from "../models/User.js";
import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import { requireAuth, allowRoles } from "../middleware/auth.js";
const router = Router();
router.use(requireAuth, allowRoles("admin"));
router.get("/overview", async (req, res) => {
  const [teachers, students, quizzes, sessions, activeSessions] = await Promise.all([
    User.countDocuments({ role: "teacher" }), User.countDocuments({ role: "student" }),
    Quiz.countDocuments(), QuizSession.countDocuments(), QuizSession.countDocuments({ status: "ACTIVE" })
  ]);
  res.json({ stats: { teachers, students, quizzes, sessions, activeSessions } });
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
export default router;
