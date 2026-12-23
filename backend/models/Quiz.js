import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  imageUrl: { type: String, default: "", trim: true },
  options: {
    type: [String], validate: v => Array.isArray(v) && v.length === 4
  },
  correctIndex: { type: Number, min: 0, max: 3, required: true },
  timeLimit: { type: Number, min: 5, max: 120, default: 20 },
  points: { type: Number, min: 100, max: 5000, default: 1000 }
});

const quizSchema = new mongoose.Schema({
  teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, default: "", maxlength: 500 },
  category: { type: String, default: "General" },
  questions: { type: [questionSchema], validate: v => v.length > 0 }
}, { timestamps: true });

export default mongoose.model("Quiz", quizSchema);
