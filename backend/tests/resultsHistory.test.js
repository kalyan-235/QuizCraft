import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import app from "../app.js";
import User from "../models/User.js";
import QuizSession from "../models/QuizSession.js";
import Participant from "../models/Participant.js";
import Result from "../models/Result.js";

test("joining links authenticated students but leaves guests unlinked", async t => {
  const secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "history-test";
  t.after(() => { if (secret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = secret; });
  t.mock.method(User, "findById", async id => ({ _id: id, role: "student", isActive: true }));
  t.mock.method(QuizSession, "findOne", async () => ({ _id: "room", gamePin: "123456", quizSnapshot: { title: "History" } }));
  t.mock.method(Participant, "findOne", async () => null);
  const created = [];
  t.mock.method(Participant, "create", async data => { created.push(data); return { ...data, _id: "player" }; });
  app.set("io", { to: () => ({ emit() {} }) });
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = `http://127.0.0.1:${server.address().port}/api/sessions/join`;
  const join = token => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ gamePin: "123456", displayName: "Player" }) });
  const guest = await join();
  assert.equal(guest.status, 201);
  assert.equal((await guest.json()).accountId, null);
  const student = await join(jwt.sign({ sub: "student1" }, process.env.JWT_SECRET));
  assert.equal(student.status, 201);
  assert.equal((await student.json()).accountId, "student1");
  assert.deepEqual(created.map(player => player.userId), [null, "student1"]);
  assert.equal((await join("bad-token")).status, 401);
});

test("student history includes only approved completed sessions linked to that account", async t => {
  const { getMyResults } = await import("../controllers/sessionController.js");
  const participant = { _id: "p1", sessionId: "s1", totalScore: 750 };
  t.mock.method(Participant, "find", filter => {
    assert.deepEqual(filter, { userId: "student", approvalStatus: "APPROVED" });
    return { sort() { return this; }, lean: async () => [participant] };
  });
  t.mock.method(QuizSession, "countDocuments", async filter => { assert.equal(filter.status, "COMPLETED"); return 1; });
  t.mock.method(QuizSession, "find", filter => {
    assert.deepEqual(filter._id.$in, ["s1"]);
    return { sort() { return this; }, limit() { return this; }, populate() { return this; }, lean: async () => [{ _id: "s1", quizSnapshot: { title: "Original" }, endedAt: new Date(1000) }] };
  });
  t.mock.method(Result, "find", () => ({ lean: async () => [{ sessionId: "s1", leaderboard: [{ participantId: "p1", totalScore: 750, rank: 2 }] }] }));
  const res = { json(body) { this.body = body; } };
  await getMyResults({ user: { _id: "student" } }, res);
  assert.equal(res.body.total, 1);
  assert.deepEqual(res.body.results[0], { sessionId: "s1", title: "Original", completedAt: new Date(1000), score: 750, rank: 2 });
});
