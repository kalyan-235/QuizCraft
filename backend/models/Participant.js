import mongoose from "mongoose";

const participantSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "QuizSession", required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  displayName: { type: String, required: true, trim: true, maxlength: 40 },
  avatarId: { type: Number, min: 0, max: 23, default: 0 },
  approvalStatus: { type: String, enum: ["PENDING", "APPROVED", "REJECTED"], default: "APPROVED" },
  totalScore: { type: Number, default: 0 },
  joinedAt: { type: Date, default: Date.now }
}, { timestamps: true });

participantSchema.index({ sessionId: 1, displayName: 1 });
export default mongoose.model("Participant", participantSchema);
