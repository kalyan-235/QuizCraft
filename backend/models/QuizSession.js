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
  questionAdvanceMode: { type: String, enum: ["automatic", "manual"], default: "automatic" },
  questionStartedAt: Date,
  questionEndsAt: Date,
  revealEndsAt: Date,
  lastRevealedQuestionIndex: { type: Number, default: -1 },
  startedAt: Date,
  endedAt: Date,
  targetedStudentIds: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [] },
  joinLimit: { type: Number, default: null },
  joinMode: { type: String, enum: ["open", "approval", "targeted"], default: "open" },
  pendingRequests: { type: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    displayName: String,
    avatarId: { type: Number, default: 0 },
    participantId: mongoose.Schema.Types.ObjectId,
    requestedAt: { type: Date, default: Date.now }
  }], default: [] }
}, { timestamps: true });

export default mongoose.model("QuizSession", sessionSchema);
