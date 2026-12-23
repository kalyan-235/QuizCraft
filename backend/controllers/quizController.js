import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import { withSessionLock } from "../sockets/gameSocket.js";

function prepareQuiz(body, existing) {
  const title = body.title ?? existing?.title;
  const questions = body.questions ?? existing?.questions;
  const timeLimit = Number(body.timeLimit ?? questions?.[0]?.timeLimit ?? 20);
  if (typeof title !== "string" || !title.trim() || title.trim().length > 120 || !Array.isArray(questions) || !questions.length) {
    return { error: "Title and at least one question are required" };
  }
  if (body.description != null && (typeof body.description !== "string" || body.description.length > 500)) {
    return { error: "Description must be at most 500 characters" };
  }
  if (!Number.isInteger(timeLimit) || timeLimit < 5 || timeLimit > 120) {
    return { error: "Question time must be between 5 and 120 seconds" };
  }
  for (const q of questions) {
    if (!q || typeof q.text !== "string" || !q.text.trim() || q.text.trim().length > 1000 || !Array.isArray(q.options) || q.options.length !== 4 ||
        q.options.some(option => typeof option !== "string" || !option.trim()) ||
        q.correctIndex === "" || q.correctIndex == null ||
        !Number.isInteger(Number(q.correctIndex)) || Number(q.correctIndex) < 0 || Number(q.correctIndex) > 3) {
      return { error: "Each question needs text, four options and a correct answer" };
    }
    if (q.points != null && (!Number.isFinite(Number(q.points)) || Number(q.points) < 100 || Number(q.points) > 5000)) {
      return { error: "Question points must be between 100 and 5000" };
    }
  }
  return {
    title,
    description: body.description ?? existing?.description,
    category: body.category ?? existing?.category,
    questions: questions.map(q => ({ ...(q.toObject ? q.toObject() : q), timeLimit }))
  };
}

export async function createQuiz(req, res) {
  const data = prepareQuiz(req.body);
  if (data.error) return res.status(400).json({ message: data.error });
  const quiz = await Quiz.create({ teacherId: req.user._id, ...data });
  res.status(201).json({ quiz });
}

export async function listQuizzes(req, res) {
  const quizzes = await Quiz.find().sort({ updatedAt: -1 });
  res.json({ quizzes });
}

export async function getQuiz(req, res) {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return res.status(404).json({ message: "Quiz not found" });
  res.json({ quiz });
}

export async function updateQuiz(req, res) {
  return withSessionLock(`quiz:${req.params.id}`, async () => {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    const data = prepareQuiz(req.body, quiz);
    if (data.error) return res.status(400).json({ message: data.error });
    if (await QuizSession.exists({ quizId: quiz._id, status: "ACTIVE" })) {
      return res.status(409).json({ message: "Wait until the active quiz session finishes before editing" });
    }
    await QuizSession.updateMany(
      { quizId: quiz._id, quizSnapshot: { $exists: false } },
      { $set: { quizSnapshot: { questions: quiz.toObject().questions } } }
    );
    Object.assign(quiz, data);
    await quiz.save();
    res.json({ quiz });
  });
}

export async function deleteQuiz(req, res) {
  return withSessionLock(`quiz:${req.params.id}`, async () => {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: "Quiz not found" });
    if (await QuizSession.exists({ quizId: quiz._id })) return res.status(409).json({ message: "Quizzes with sessions cannot be deleted" });
    await quiz.deleteOne();
    res.json({ message: "Quiz deleted" });
  });
}
