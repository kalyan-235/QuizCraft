import test from "node:test";
import assert from "node:assert/strict";
import QuizSession from "../models/QuizSession.js";
import Quiz from "../models/Quiz.js";
import Participant from "../models/Participant.js";
import Answer from "../models/Answer.js";
import Result from "../models/Result.js";
import { joinSession } from "../controllers/sessionController.js";
import { registerGameSocket, restoreGameTimers, withSessionLock } from "../sockets/gameSocket.js";

test("approval, anonymous results, five-second automatic reveals, and final ranking", async t => {
  const session = {
    _id: "room", teacherId: "teacher", quizId: "quiz", gamePin: "294860",
    status: "WAITING", currentQuestionIndex: -1, lastRevealedQuestionIndex: -1, autoAdvance: false,
    joinMode: "approval", joinLimit: null, targetedStudentIds: [], pendingRequests: [],
    async save() {
      if (this.lastRevealedQuestionIndex === 0 && this.revealEndsAt && !this.delayedRevealSave) {
        this.delayedRevealSave = true;
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      this.updatedAt = new Date();
    }
  };
  const quiz = { questions: Array.from({ length: 2 }, (_, i) => ({
    text: `Question ${i + 1}`, options: ["A", "B", "C", "D"], correctIndex: 0, timeLimit: 0.6, points: 1000
  })) };
  session.quizSnapshot = structuredClone(quiz);
  quiz.questions[0].text = "Edited after room creation";
  quiz.questions[0].correctIndex = 1;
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
  t.mock.method(QuizSession, "find", async () => [session]);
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
    to(target) { return { emit: (name, data) => events.push({ target, name, data, at: Date.now() }) }; }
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
  const teacher = makeSocket({ sub: "admin", role: "admin" });
  const oldTeacher = makeSocket({ sub: "teacher", role: "teacher" });
  const alice = makeSocket(null);
  const bob = makeSocket(null);
  const dana = makeSocket(null);
  async function request(name, pin = "294860", avatarId = 0) {
    const response = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
    await joinSession({ body: { gamePin: pin, displayName: name, avatarId }, app: { get: () => io } }, response);
    return response;
  }
  async function waitFor(name, count = 1) {
    const deadline = Date.now() + 8000;
    while (events.filter(event => event.name === name).length < count) {
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${name}`);
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    return events.filter(event => event.name === name)[count - 1].data;
  }

  assert.equal((await request("Alice", "12345")).statusCode, 400);
  assert.equal((await request("Alice", "294860", 24)).statusCode, 400);
  assert.equal((await oldTeacher.send("teacher:host", { sessionId: "room" })).ok, false);
  const aliceRequest = await request("Alice", "294860", 23);
  assert.equal(aliceRequest.statusCode, 201);
  assert.equal(aliceRequest.body.avatarId, 23);
  assert.equal(events.find(e => e.name === "join-request").data.avatarId, 23);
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
  assert.equal((await request("Dana")).statusCode, 201);
  assert.equal((await teacher.send("teacher:decide", { sessionId: "room", participantId: "player5", approve: true })).ok, true);
  assert.equal((await dana.send("player:join", { sessionId: "room", participantId: "player5" })).approvalStatus, "APPROVED");
  const hostSnapshot = await teacher.send("teacher:host", { sessionId: "room" });
  assert.deepEqual(hostSnapshot.players.map(p => p.displayName), ["Alice", "Bob", "Dana"]);
  assert.deepEqual(hostSnapshot.requests, []);

  assert.equal((await teacher.send("teacher:start", { sessionId: "room" })).ok, true);
  assert.equal(events.find(e => e.name === "new-question").data.text, "Question 1");
  assert.equal((await teacher.send("teacher:next", { sessionId: "room", questionIndex: 0 })).ok, false);
  assert.equal("correctIndex" in events.find(e => e.name === "new-question").data, false);
  const answer = await alice.send("player:answer", { questionIndex: 0, selectedIndex: 0 });
  assert.deepEqual(answer, { ok: true });
  const duringQuestion = await alice.send("player:join", { sessionId: "room", participantId: "player1" });
  assert.equal(duringQuestion.selectedIndex, 0);
  assert.equal(duringQuestion.results, null);
  assert.equal("leaderboard" in duringQuestion, false);
  assert.equal("correctIndex" in duringQuestion.question, false);
  const blocker = withSessionLock("room", () => new Promise(resolve => setTimeout(resolve, 700)));
  const bobAnswer = bob.send("player:answer", { questionIndex: 0, selectedIndex: 1 });
  assert.equal(events.some(e => e.name === "question-ended" || e.name === "leaderboard-update"), false);
  await blocker;
  assert.equal((await bobAnswer).ok, true);
  const firstResults = await waitFor("question-ended");
  const firstScores = await waitFor("leaderboard-update");
  assert.deepEqual(firstResults.counts, [1, 1, 0, 0]);
  assert.equal(firstResults.correctIndex, 0);
  assert.equal(JSON.stringify(firstResults).includes("Alice"), false);
  assert.equal("answers" in firstResults, false);
  assert.equal(firstScores[0].avatarId, 23);
  assert.equal(firstScores[0].pointsEarned, answers[0].score);
  assert.equal(firstScores[0].totalScore, answers[0].score);
  const firstReveal = events.find(e => e.name === "question-ended");
  assert.ok(firstResults.revealEndsAt - firstReveal.at >= 4990 && firstResults.revealEndsAt - firstReveal.at <= 5000);
  assert.equal(session.currentQuestionIndex, 0);
  assert.equal((await teacher.send("teacher:next", { sessionId: "room", questionIndex: 0 })).ok, false);
  assert.equal((await alice.send("player:answer", { questionIndex: 0, selectedIndex: 1 })).ok, false);
  const reconnect = await alice.send("player:join", { sessionId: "room", participantId: "player1" });
  assert.deepEqual(reconnect.results.counts, [1, 1, 0, 0]);
  assert.equal(reconnect.selectedIndex, 0);
  assert.equal(reconnect.leaderboard[0].pointsEarned, answers[0].score);
  const wrongAnswer = await bob.send("player:join", { sessionId: "room", participantId: "player2" });
  assert.equal(wrongAnswer.selectedIndex, 1);
  assert.notEqual(wrongAnswer.selectedIndex, wrongAnswer.results.correctIndex);
  const noAnswer = await dana.send("player:join", { sessionId: "room", participantId: "player5" });
  assert.equal(noAnswer.selectedIndex, null);
  await restoreGameTimers(io);
  assert.equal(session.revealEndsAt.getTime(), firstResults.revealEndsAt);
  await new Promise(resolve => setTimeout(resolve, 4700));
  assert.equal(session.currentQuestionIndex, 0);
  await waitFor("new-question", 2);
  const secondQuestion = events.filter(e => e.name === "new-question")[1];
  assert.ok(secondQuestion.at >= firstResults.revealEndsAt);
  assert.equal(session.currentQuestionIndex, 1);
  assert.equal((await alice.send("player:answer", { questionIndex: 1, selectedIndex: 0 })).ok, true);
  const nextQuestionReconnect = await bob.send("player:join", { sessionId: "room", participantId: "player2" });
  assert.equal(nextQuestionReconnect.leaderboard[0].totalScore, firstScores[0].totalScore);
  assert.equal("pointsEarned" in nextQuestionReconnect.leaderboard[0], false);
  await waitFor("question-ended", 2);
  const secondReveal = events.filter(e => e.name === "question-ended")[1];
  assert.deepEqual(secondReveal.data.counts, [1, 0, 0, 0]);
  const secondScores = await waitFor("leaderboard-update", 2);
  assert.equal(secondScores[0].pointsEarned, answers[2].score);
  assert.equal(secondScores[0].totalScore, answers[0].score + answers[2].score);
  assert.equal(secondScores[1].pointsEarned, 0);
  await waitFor("quiz-completed");
  assert.ok(events.find(e => e.name === "quiz-completed").at >= secondReveal.data.revealEndsAt);
  assert.equal(session.status, "COMPLETED");
  assert.deepEqual(savedResult.leaderboard.map(p => p.displayName), ["Alice", "Bob", "Dana"]);
  assert.deepEqual(savedResult.leaderboard.map(p => p.rank), [1, 2, 3]);
  const rejoined = await alice.send("player:join", { sessionId: "room", participantId: "player1" });
  assert.equal(rejoined.status, "COMPLETED");
  assert.equal(rejoined.leaderboard[0].participantId, "player1");
  assert.equal(rejoined.completedAt, session.endedAt.getTime());
});

test("an expired reveal resumes and completes after a server restart", async t => {
  const session = {
    _id: "restored-room", quizId: "quiz", teacherId: "admin", status: "ACTIVE",
    currentQuestionIndex: 0, lastRevealedQuestionIndex: 0,
    revealEndsAt: new Date(Date.now() - 1000),
    quizSnapshot: { questions: [{ text: "One" }] },
    async save() {}
  };
  t.mock.method(QuizSession, "find", async () => [session]);
  t.mock.method(QuizSession, "findById", async () => session);
  t.mock.method(Participant, "find", () => ({ sort() { return this; }, lean: async () => [] }));
  t.mock.method(Result, "findOneAndUpdate", async () => {});
  let resolveCompletion;
  const completion = new Promise(resolve => { resolveCompletion = resolve; });
  const io = { to: () => ({ emit(name) { if (name === "quiz-completed") resolveCompletion(); } }) };
  await restoreGameTimers(io);
  await Promise.race([completion, new Promise((_, reject) => setTimeout(() => reject(new Error("Restore timed out")), 1000))]);
  assert.equal(session.status, "COMPLETED");
});

test("manual rooms wait for an admin to advance each revealed question", async t => {
  const session = {
    _id: "manual-room", quizId: "quiz", teacherId: "admin", status: "WAITING",
    currentQuestionIndex: -1, lastRevealedQuestionIndex: -1, questionAdvanceMode: "manual",
    quizSnapshot: { questions: Array.from({ length: 2 }, (_, index) => ({
      text: `Question ${index + 1}`, options: ["A", "B", "C", "D"], correctIndex: 0, timeLimit: 0.05, points: 1000
    })) },
    async save() {}
  };
  t.mock.method(QuizSession, "findOne", async filter => filter.status === session.status ? session : null);
  t.mock.method(QuizSession, "findById", async () => session);
  t.mock.method(QuizSession, "find", async () => [session]);
  t.mock.method(Participant, "exists", async () => false);
  t.mock.method(Participant, "find", () => ({ select() { return this; }, sort() { return this; }, lean: async () => [], then(resolve, reject) { return Promise.resolve([]).then(resolve, reject); } }));
  t.mock.method(Answer, "find", async () => []);
  t.mock.method(Result, "findOneAndUpdate", async () => {});

  const events = [];
  let connect;
  const io = { use() {}, on(_name, handler) { connect = handler; }, to: () => ({ emit(name, data) { events.push({ name, data }); } }) };
  registerGameSocket(io);
  function makeSocket(user) {
    const handlers = {};
    connect({ user, data: {}, on(name, handler) { handlers[name] = handler; }, join() {} });
    return async (name, data) => {
      let response;
      await handlers[name](data, value => { response = value; });
      return response;
    };
  }
  const admin = makeSocket({ sub: "admin", role: "admin" });
  const student = makeSocket(null);
  async function waitFor(name, count) {
    const deadline = Date.now() + 2000;
    while (events.filter(event => event.name === name).length < count) {
      if (Date.now() > deadline) throw new Error(`Timed out waiting for ${name}`);
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    return events.filter(event => event.name === name)[count - 1].data;
  }

  assert.equal((await admin("teacher:start", { sessionId: session._id })).ok, true);
  assert.equal((await admin("teacher:next", { sessionId: session._id, questionIndex: 0 })).ok, false);
  const firstResults = await waitFor("question-ended", 1);
  assert.equal(firstResults.revealEndsAt, null);
  assert.equal((await student("teacher:next", { sessionId: session._id, questionIndex: 0 })).ok, false);
  const snapshot = await admin("teacher:host", { sessionId: session._id });
  assert.equal(snapshot.questionAdvanceMode, "manual");
  assert.equal(snapshot.results.revealEndsAt, null);
  session.revealEndsAt = new Date(Date.now() - 1000);
  await restoreGameTimers(io);
  await new Promise(resolve => setTimeout(resolve, 5200));
  assert.equal(session.currentQuestionIndex, 0);
  session.revealEndsAt = undefined;

  assert.equal((await admin("teacher:next", { sessionId: session._id, questionIndex: 0 })).ok, true);
  assert.equal(session.currentQuestionIndex, 1);
  assert.equal((await admin("teacher:next", { sessionId: session._id, questionIndex: 0 })).ok, false);
  assert.equal((await waitFor("question-ended", 2)).revealEndsAt, null);
  assert.equal((await admin("teacher:next", { sessionId: session._id, questionIndex: 1 })).ok, true);
  assert.equal(session.status, "COMPLETED");
  assert.equal(events.filter(event => event.name === "quiz-completed").length, 1);
});
