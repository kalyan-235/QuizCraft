import mongoose from "mongoose";

const answerSchema = new mongoose.Schema({
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "QuizSession", required: true },
  participantId: { type: mongoose.Schema.Types.ObjectId, ref: "Participant", required: true },
  questionIndex: { type: Number, required: true },
  selectedIndex: { type: Number, min: 0, max: 3, required: true },
  isCorrect: { type: Boolean, required: true },
  responseMs: { type: Number, required: true },
  score: { type: Number, default: 0 }
}, { timestamps: true });

answerSchema.index({ sessionId: 1, participantId: 1, questionIndex: 1 }, { unique: true });
export default mongoose.model("Answer", answerSchema);
