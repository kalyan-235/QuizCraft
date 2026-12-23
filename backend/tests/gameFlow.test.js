import test from "node:test";
import assert from "node:assert/strict";
import QuizSession from "../models/QuizSession.js";
import Quiz from "../models/Quiz.js";
import Participant from "../models/Participant.js";
import Answer from "../models/Answer.js";
import Result from "../models/Result.js";
import { joinSession } from "../controllers/sessionController.js";
import { registerGameSocket, withSessionLock } from "../sockets/gameSocket.js";

test("approval, hidden answers, manual and automatic progression, and final ranking", async t => {
  const session = {
    _id: "room", teacherId: "teacher", quizId: "quiz", gamePin: "294860",
    status: "WAITING", currentQuestionIndex: -1, lastRevealedQuestionIndex: -1, autoAdvance: false,
    async save() { this.updatedAt = new Date(); }
  };
  const quiz = { questions: Array.from({ length: 3 }, (_, i) => ({
    text: `Question ${i + 1}`, options: ["A", "B", "C", "D"], correctIndex: 0, timeLimit: 0.6, points: 1000
  })) };
  const players = [];
  const answers = [];
  let savedResult;
  const query = value => ({
    select() { return this; },
    sort() { if (Array.isArray(value)) value.sort((a, b) => b.totalScore - a.totalScore); return this; },
    lean: async () => value,
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
  });
  const matches = (item, filter) => Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === "object" && "$ne" in value) return item[key] !== value.$ne;
    if (value && typeof value === "object" && "$nin" in value) return !value.$nin.includes(item[key]);
    if (value && typeof value === "object" && "$in" in value) return value.$in.includes(item[key]);
    return item[key] === value;
  });
  t.mock.method(QuizSession, "findOne", async filter => matches(session, filter) ? session : null);
  t.mock.method(QuizSession, "findById", async id => id === session._id ? session : null);
  t.mock.method(Quiz, "findById", async () => quiz);
  t.mock.method(Participant, "find", filter => query(players.filter(p => matches(p, filter))));
  t.mock.method(Participant, "findOne", async filter => players.find(p => matches(p, filter)) || null);
  t.mock.method(Participant, "exists", async filter => players.some(p => matches(p, filter)));
  t.mock.method(Participant, "create", async data => {
    const player = { ...data, _id: `player${players.length + 1}`, totalScore: 0 };
    players.push(player);
    return player;
  });
  t.mock.method(Participant, "findOneAndUpdate", (filter, update) => {
    const player = players.find(p => matches(p, filter));
    if (player) Object.assign(player, update);
    return query(player || null);
  });
  t.mock.method(Participant, "findByIdAndUpdate", async (id, update) => {
    players.find(p => p._id === id).totalScore += update.$inc.totalScore;
  });
  t.mock.method(Participant, "findById", id => query(players.find(p => p._id === id)));
  t.mock.method(Answer, "find", async filter => answers.filter(a => matches(a, filter)));
  t.mock.method(Answer, "findOne", async filter => answers.find(a => matches(a, filter)) || null);
  t.mock.method(Answer, "create", async data => { answers.push(data); return data; });
  t.mock.method(Result, "findOneAndUpdate", async (filter, data) => { savedResult = data; });

  const events = [];
  let connect;
  const io = {
    use() {},
    on(name, callback) { if (name === "connection") connect = callback; },
    to(target) { return { emit: (name, data) => events.push({ target, name, data }) }; }
  };
  registerGameSocket(io);
  function makeSocket(user) {
    const handlers = {};
    const socket = { user, data: {}, on: (name, fn) => { handlers[name] = fn; }, join() {} };
    connect(socket);
    return {
      async send(name, data) {
        let response;
        await handlers[name](data, value => { response = value; });
        return response;
      }
    };
  }
  const teacher = makeSocket({ sub: "teacher", role: "teacher" });
  const alice = makeSocket(null);
  const bob = makeSocket(null);
  async function request(name, pin = "294860") {
    const response = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
    await joinSession({ body: { gamePin: pin, displayName: name }, app: { get: () => io } }, response);
    return response;
  }
  async function waitFor(name, count = 1) {
    const deadline = Date.now() + 3000;
    while (events.filter(event => event.name === name).length < count) {
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${name}`);
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return events.filter(event => event.name === name)[count - 1].data;
  }

  assert.equal((await request("Alice", "12345")).statusCode, 400);
  assert.equal((await request("Alice")).statusCode, 201);
  assert.equal((await request("Alice")).statusCode, 409);
  assert.equal((await alice.send("player:join", { sessionId: "room", participantId: "player1" })).approvalStatus, "PENDING");
  assert.equal((await alice.send("player:answer", { questionIndex: 0, selectedIndex: 0 })).ok, false);
  assert.equal((await teacher.send("teacher:start", { sessionId: "room" })).ok, false);
  assert.equal((await teacher.send("teacher:decide", { sessionId: "room", participantId: "player1", approve: true })).ok, true);
  assert.deepEqual((await alice.send("player:join", { sessionId: "room", participantId: "player1" })).players.map(p => p.displayName), ["Alice"]);
  assert.equal((await request("Bob")).statusCode, 201);
  assert.equal((await teacher.send("teacher:decide", { sessionId: "room", participantId: "player2", approve: true })).ok, true);
  assert.equal(events.filter(e => e.name === "player-approved").at(-1).data.displayName, "Bob");
  assert.deepEqual((await bob.send("player:join", { sessionId: "room", participantId: "player2" })).players.map(p => p.displayName), ["Alice", "Bob"]);
  assert.equal((await request("Cara")).statusCode, 201);
  assert.equal((await alice.send("teacher:decide", { sessionId: "room", participantId: "player3", approve: true })).ok, false);
  assert.equal((await teacher.send("teacher:decide", { sessionId: "room", participantId: "player3", approve: false })).ok, true);
  assert.equal((await request("Cara")).statusCode, 201);
  assert.equal((await teacher.send("teacher:decide", { sessionId: "room", participantId: "player4", approve: false })).ok, true);
  const hostSnapshot = await teacher.send("teacher:host", { sessionId: "room" });
  assert.deepEqual(hostSnapshot.players.map(p => p.displayName), ["Alice", "Bob"]);
  assert.deepEqual(hostSnapshot.requests, []);

  assert.equal((await teacher.send("teacher:start", { sessionId: "room" })).ok, true);
  assert.equal((await teacher.send("teacher:next", { sessionId: "room", questionIndex: 0 })).ok, false);
  assert.equal("correctIndex" in events.find(e => e.name === "new-question").data, false);
  const answer = await alice.send("player:answer", { questionIndex: 0, selectedIndex: 0 });
  assert.deepEqual(answer, { ok: true });
  const duringQuestion = await alice.send("player:join", { sessionId: "room", participantId: "player1" });
  assert.equal(duringQuestion.selectedIndex, 0);
  assert.equal(duringQuestion.results, null);
  assert.equal("correctIndex" in duringQuestion.question, false);
  const blocker = withSessionLock("room", () => new Promise(resolve => setTimeout(resolve, 700)));
  const bobAnswer = bob.send("player:answer", { questionIndex: 0, selectedIndex: 1 });
  assert.equal(events.some(e => e.name === "question-ended" || e.name === "leaderboard-update"), false);
  await blocker;
  assert.equal((await bobAnswer).ok, true);
  const firstResults = await waitFor("question-ended");
  assert.deepEqual(firstResults.answers.map(a => a.result), ["CORRECT", "WRONG"]);
  assert.equal(session.currentQuestionIndex, 0);
  assert.equal((await teacher.send("teacher:next", { sessionId: "room", questionIndex: 0 })).ok, true);
  assert.equal(session.currentQuestionIndex, 1);
  assert.equal((await teacher.send("teacher:auto-advance", { sessionId: "room", enabled: true })).ok, true);
  await waitFor("question-ended", 2);
  await waitFor("new-question", 3);
  assert.equal(session.currentQuestionIndex, 2);
  await waitFor("quiz-completed");
  assert.equal(session.status, "COMPLETED");
  assert.deepEqual(savedResult.leaderboard.map(p => p.displayName), ["Alice", "Bob"]);
  assert.deepEqual(savedResult.leaderboard.map(p => p.rank), [1, 2]);
  const rejoined = await alice.send("player:join", { sessionId: "room", participantId: "player1" });
  assert.equal(rejoined.status, "COMPLETED");
  assert.equal(rejoined.leaderboard[0].participantId, "player1");
});
