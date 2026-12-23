import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true, index: true },
  quizSnapshot: { type: mongoose.Schema.Types.Mixed },
  leaderboardSnapshot: { type: [mongoose.Schema.Types.Mixed], default: undefined },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  gamePin: { type: String, required: true, unique: true, index: true },
  status: { type: String, enum: ["WAITING", "ACTIVE", "COMPLETED"], default: "WAITING", index: true },
  currentQuestionIndex: { type: Number, default: -1 },
  autoAdvance: { type: Boolean, default: false },
  questionStartedAt: Date,
  questionEndsAt: Date,
  revealEndsAt: Date,
  lastRevealedQuestionIndex: { type: Number, default: -1 },
  startedAt: Date,
  endedAt: Date
}, { timestamps: true });

export default mongoose.model("QuizSession", sessionSchema);
