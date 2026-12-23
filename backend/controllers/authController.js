import bcrypt from "bcryptjs";
import { validationResult } from "express-validator";
import User from "../models/User.js";
import { signToken } from "../utils/token.js";

export async function register(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });
  const { name, email, password, role = "student" } = req.body;
  if (role !== "student") return res.status(403).json({ message: "Public registration is only available for students" });
  const normalized = email.toLowerCase().trim();
  if (await User.exists({ email: normalized })) return res.status(409).json({ message: "Email already registered" });
  const hash = await bcrypt.hash(password, 12);
  const user = await User.create({ name, email: normalized, password: hash, role });
  res.status(201).json({ token: signToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}

export async function login(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });
  const user = await User.findOne({ email: req.body.email.toLowerCase().trim() }).select("+password");
  if (!user || !await bcrypt.compare(req.body.password, user.password)) return res.status(401).json({ message: "Invalid email or password" });
  if (!user.isActive) return res.status(403).json({ message: "Account is deactivated" });
  if (user.role === "teacher") return res.status(403).json({ message: "Teacher accounts are no longer supported. Contact the administrator." });
  res.json({ token: signToken(user), user: { id: user._id, name: user.name, email: user.email, role: user.role } });
}

export async function me(req, res) {
  res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email, role: req.user.role } });
}
