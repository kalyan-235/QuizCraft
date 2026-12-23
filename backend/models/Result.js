import mongoose from "mongoose";

const resultSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "QuizSession", required: true, unique: true },
  quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true },
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  leaderboard: [{
    participantId: mongoose.Schema.Types.ObjectId,
    displayName: String,
    avatarId: { type: Number, default: 0 },
    totalScore: Number,
    rank: Number
  }],
  completedAt: { type: Date, default: Date.now }
});

export default mongoose.model("Result", resultSchema);
