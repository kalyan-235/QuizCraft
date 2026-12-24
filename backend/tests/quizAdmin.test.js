import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import app from "../app.js";
import User from "../models/User.js";
import Quiz from "../models/Quiz.js";
import QuizSession from "../models/QuizSession.js";
import Result from "../models/Result.js";
import { createQuiz, updateQuiz } from "../controllers/quizController.js";
import { createSession } from "../controllers/sessionController.js";

const question = (text, timeLimit = 20) => ({
  text, options: ["A", "B", "C", "D"], correctIndex: 0, timeLimit, points: 1000
});
const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; }
});

test("creation applies one validated timer to all questions", async t => {
  let created;
  t.mock.method(Quiz, "create", async data => { created = data; return data; });
  const req = { user: { _id: "admin" }, body: { title: "Quiz", timeLimit: 35, questions: [question("One", 10), question("Two", 60)] } };
  const res = response();
  await createQuiz(req, res);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(created.questions.map(q => q.timeLimit), [35, 35]);

  req.body.timeLimit = 121;
  const invalid = response();
  await createQuiz(req, invalid);
  assert.equal(invalid.statusCode, 400);

  req.body.timeLimit = 30;
  req.body.questions = [null];
  const invalidQuestion = response();
  await createQuiz(req, invalidQuestion);
  assert.equal(invalidQuestion.statusCode, 400);
});

test("admin edits an old teacher quiz and preserves previous session questions", async t => {
  const original = [question("Old one", 10), question("Old two", 30)];
  const quiz = {
    _id: "quiz", teacherId: "old-teacher", title: "Old quiz", questions: original,
    toObject() { return { questions: this.questions.map(q => ({ ...q })) }; },
    async save() { this.saved = true; }
  };
  let snapshot;
  t.mock.method(Quiz, "findById", async () => quiz);
  t.mock.method(QuizSession, "exists", async () => false);
  t.mock.method(QuizSession, "updateMany", async (filter, update) => { snapshot = update.$set.quizSnapshot; });
  const res = response();
  await updateQuiz({
    params: { id: "quiz" }, user: { _id: "admin", role: "admin" },
    body: { title: "Updated", timeLimit: 45, questions: [question("Edited"), question("New")] }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(quiz.saved, true);
  assert.deepEqual(quiz.questions.map(q => [q.text, q.timeLimit]), [["Edited", 45], ["New", 45]]);
  assert.deepEqual(snapshot.questions.map(q => [q.text, q.timeLimit]), [["Old one", 10], ["Old two", 30]]);
});

test("editing is rejected while a session is active", async t => {
  const quiz = { _id: "quiz", title: "Quiz", questions: [question("One")] };
  t.mock.method(Quiz, "findById", async () => quiz);
  t.mock.method(QuizSession, "exists", async () => true);
  const res = response();
  await updateQuiz({ params: { id: "quiz" }, body: { timeLimit: 30 } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(quiz.questions[0].timeLimit, 20);
});

test("admin can host a teacher's old quiz using a session snapshot", async t => {
  const quiz = { _id: "quiz", teacherId: "old-teacher", toObject: () => ({ questions: [question("Original")] }) };
  t.mock.method(Quiz, "findById", async () => quiz);
  let saved;
  t.mock.method(QuizSession, "create", async data => { saved = data; return data; });
  const res = response();
  await createSession({ body: { quizId: "quiz" }, user: { _id: "admin" } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(saved.teacherId, "admin");
  assert.equal(saved.quizSnapshot.questions[0].text, "Original");
});

test("quiz creation is admin-only and teacher registration is disabled", async t => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  t.mock.method(User, "findById", async id => ({ _id: id, role: id, isActive: true }));
  t.mock.method(Quiz, "create", async data => data);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const health = await (await fetch(`${base}/health`)).json();
  assert.equal(health.features.manualQuestionAdvance, true);
  const postQuiz = role => fetch(`${base}/quizzes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${jwt.sign({ sub: role, role }, process.env.JWT_SECRET)}` },
    body: JSON.stringify({ title: "Quiz", timeLimit: 30, questions: [question("One")] })
  });
  assert.equal((await postQuiz("admin")).status, 201);
  assert.equal((await postQuiz("student")).status, 403);
  assert.equal((await postQuiz("teacher")).status, 401);
  const registration = await fetch(`${base}/auth/register`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Old Teacher", email: "teacher@example.com", password: "password1", role: "teacher" })
  });
  assert.equal(registration.status, 403);
});

test("admin overview counts students without querying unused teacher statistics", async t => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "test-secret";
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  t.mock.method(User, "findById", async id => ({ _id: id, role: "admin", isActive: true }));
  t.mock.method(User, "countDocuments", async filter => {
    assert.deepEqual(filter, { role: "student" });
    return 3;
  });
  t.mock.method(Quiz, "countDocuments", async () => 2);
  t.mock.method(QuizSession, "countDocuments", async (filter = {}) => filter.status === "COMPLETED" ? 1 : 0);
  t.mock.method(Result, "find", () => ({ sort() { return this; }, limit() { return this; }, populate() { return this; }, lean: async () => [] }));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/admin/overview`, {
    headers: { Authorization: `Bearer ${jwt.sign({ sub: "admin" }, process.env.JWT_SECRET)}` }
  });
  assert.equal(response.status, 200);
  const { stats } = await response.json();
  assert.equal(stats.students, 3);
  assert.equal(stats.quizzes, 2);
  assert.equal(stats.completedSessions, 1);
  assert.equal("teachers" in stats, false);
});
