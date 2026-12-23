import Quiz from "../models/Quiz.js";

function safeQuiz(quiz) {
  const q = quiz.toObject ? quiz.toObject() : quiz;
  return q;
}

export async function createQuiz(req, res) {
  const { title, description, category, questions } = req.body;
  if (!title?.trim() || !Array.isArray(questions) || !questions.length) return res.status(400).json({ message: "Title and at least one question are required" });
  for (const q of questions) {
    if (!q.text?.trim() || !Array.isArray(q.options) || q.options.length !== 4 || q.options.some(x => !String(x).trim()) || !Number.isInteger(Number(q.correctIndex)) || Number(q.correctIndex) < 0 || Number(q.correctIndex) > 3) {
      return res.status(400).json({ message: "Each question needs text, four options and a correct answer" });
    }
  }
  const quiz = await Quiz.create({ teacherId: req.user._id, title, description, category, questions });
  res.status(201).json({ quiz: safeQuiz(quiz) });
}

export async function listQuizzes(req, res) {
  const filter = req.user.role === "admin" ? {} : { teacherId: req.user._id };
  const quizzes = await Quiz.find(filter).sort({ updatedAt: -1 });
  res.json({ quizzes });
}

export async function getQuiz(req, res) {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return res.status(404).json({ message: "Quiz not found" });
  if (req.user.role !== "admin" && quiz.teacherId.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not your quiz" });
  res.json({ quiz });
}

export async function updateQuiz(req, res) {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return res.status(404).json({ message: "Quiz not found" });
  if (quiz.teacherId.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not your quiz" });
  if (req.body.questions?.some(q => !q.text?.trim() || q.options?.length !== 4 || q.correctIndex < 0 || q.correctIndex > 3)) return res.status(400).json({ message: "Invalid question data" });
  Object.assign(quiz, { title: req.body.title ?? quiz.title, description: req.body.description ?? quiz.description, category: req.body.category ?? quiz.category, questions: req.body.questions ?? quiz.questions });
  await quiz.save();
  res.json({ quiz });
}

export async function deleteQuiz(req, res) {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return res.status(404).json({ message: "Quiz not found" });
  if (quiz.teacherId.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not your quiz" });
  await quiz.deleteOne();
  res.json({ message: "Quiz deleted" });
}
