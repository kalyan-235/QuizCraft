import test from "node:test";
import assert from "node:assert/strict";
import QuizSession from "../models/QuizSession.js";
import Quiz from "../models/Quiz.js";
import Participant from "../models/Participant.js";
import User from "../models/User.js";
import StudentGroup from "../models/StudentGroup.js";
import { createTargetedSession, joinSession, waitingRoom, approveStudent, rejectStudent, kickParticipant, endSession } from "../controllers/sessionController.js";

const ID_A = "507f1f77bcf86cd799439011";
const ID_B = "507f1f77bcf86cd799439012";
const ID_C = "507f1f77bcf86cd799439013";
const response = () => ({
  statusCode: 200,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; }
});
const query = value => ({
  select() { return this; },
  sort() { return this; },
  lean: async () => value,
  then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
});
const recorder = () => {
  const events = [];
  const io = { to(target) { return { emit(name, data) { events.push({ target, name, data }); } }; } };
  return { events, io };
};
const request = (body, user, io) => ({ body, user, app: { get: () => io } });

test("targeted hosting validates input and merges group members with selected students", async t => {
  const created = [];
  t.mock.method(QuizSession, "create", async data => { created.push(data); return { ...data, _id: "sess1" }; });
  t.mock.method(StudentGroup, "findById", async id => id === "g1" ? { _id: id, memberIds: [ID_B, ID_C] } : null);
  t.mock.method(User, "find", filter => query(filter._id.$in.map(id => ({ _id: id }))));
  const quiz = {
    _id: "quiz1", title: "Targeted quiz",
    questions: [{ text: "One", options: ["A", "B", "C", "D"], correctIndex: 0, timeLimit: 20, points: 1000 }],
    toObject() { return { questions: this.questions.map(question => ({ ...question })) }; }
  };
  t.mock.method(Quiz, "findById", async () => quiz);

  const missing = response();
  await createTargetedSession(request({ joinMode: "targeted" }, { _id: "admin" }, recorder().io), missing);
  assert.equal(missing.statusCode, 400);
  assert.equal(missing.body.message, "Choose a quiz to host");

  const invalidAdvance = response();
  await createTargetedSession(request({ quizId: "quiz1", questionAdvanceMode: "invalid" }, { _id: "admin" }, recorder().io), invalidAdvance);
  assert.equal(invalidAdvance.statusCode, 400);

  for (const joinLimit of [0, 501]) {
    const invalid = response();
    await createTargetedSession(request({ quizId: "quiz1", joinMode: "targeted", joinLimit, targetedStudentIds: [ID_A] }, { _id: "admin" }, recorder().io), invalid);
    assert.equal(invalid.statusCode, 400);
  }
  const overLimit = response();
  await createTargetedSession(request({ quizId: "quiz1", joinMode: "targeted", joinLimit: 501, targetedStudentIds: [ID_A] }, { _id: "admin" }, recorder().io), overLimit);
  assert.equal(overLimit.body.message, "Join limit cannot exceed 500 students");

  const empty = response();
  await createTargetedSession(request({ quizId: "quiz1", joinMode: "targeted", groupIds: [] }, { _id: "admin" }, recorder().io), empty);
  assert.equal(empty.statusCode, 400);
  assert.equal(empty.body.message, "Choose at least one student");

  const missingGroup = response();
  await createTargetedSession(request({ quizId: "quiz1", joinMode: "targeted", groupIds: ["missing"] }, { _id: "admin" }, recorder().io), missingGroup);
  assert.equal(missingGroup.statusCode, 404);
  assert.equal(missingGroup.body.message, "Group not found");

  t.mock.method(Quiz, "findById", async () => null);
  const missingQuiz = response();
  await createTargetedSession(request({ quizId: "gone", joinMode: "targeted", targetedStudentIds: [ID_A] }, { _id: "admin" }, recorder().io), missingQuiz);
  assert.equal(missingQuiz.statusCode, 404);
  assert.equal(missingQuiz.body.message, "Quiz not found");
  t.mock.method(Quiz, "findById", async () => quiz);

  const res = response();
  await createTargetedSession(request({ quizId: "quiz1", joinMode: "targeted", joinLimit: 30, questionAdvanceMode: "manual", targetedStudentIds: [ID_A, ID_B], groupIds: ["g1"] }, { _id: "admin" }, recorder().io), res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.session._id, "sess1");
  const doc = created.at(-1);
  assert.equal(doc.joinMode, "targeted");
  assert.equal(doc.questionAdvanceMode, "manual");
  assert.equal(doc.joinLimit, 30);
  assert.equal(doc.targetedStudentIds.length, 3);
  for (const id of [ID_A, ID_B, ID_C]) assert.ok(doc.targetedStudentIds.includes(id));
  assert.equal(doc.quizSnapshot.questions.length, 1);
  assert.match(String(doc.gamePin), /^\d{6}$/);
  assert.equal(doc.teacherId, "admin");

  const fallback = response();
  await createTargetedSession(request({ quizId: "quiz1", joinMode: "nonsense" }, { _id: "admin" }, recorder().io), fallback);
  assert.equal(fallback.statusCode, 201);
  assert.equal(created.at(-1).joinMode, "open");
  assert.equal(created.at(-1).questionAdvanceMode, "automatic");
  assert.deepEqual(created.at(-1).targetedStudentIds, []);
});

test("joining enforces targeted invites, join limits, and approval pending state", async t => {
  let session = null;
  let count = 0;
  const created = [];
  const saves = { count: 0 };
  const makeSession = overrides => ({ gamePin: "111111", status: "WAITING", quizSnapshot: { title: "History" }, pendingRequests: [], async save() { saves.count += 1; }, ...overrides });
  t.mock.method(QuizSession, "findOne", async filter => (filter.gamePin ? session.gamePin === String(filter.gamePin) && session.status === filter.status : session.status === filter.status) ? session : null);
  t.mock.method(Participant, "findOne", async () => null);
  t.mock.method(Participant, "countDocuments", async () => count);
  t.mock.method(Participant, "create", async data => { created.push(data); return { ...data, _id: `p${created.length}` }; });
  const { events, io } = recorder();

  session = makeSession({ _id: "room1" });
  const guest = response();
  await joinSession(request({ gamePin: "111111", displayName: "Guest", avatarId: 7 }, null, io), guest);
  assert.equal(guest.statusCode, 201);
  assert.equal(created.at(-1).approvalStatus, "APPROVED");
  assert.equal(created.at(-1).userId, null);
  assert.equal(guest.body.accountId, null);
  assert.equal(guest.body.participantId, "p1");
  assert.equal(guest.body.quizTitle, "History");
  assert.equal(events.find(event => event.name === "player-approved").target, "session:room1");
  const openJoin = events.find(event => event.name === "join-request");
  assert.equal(openJoin.target, "host:room1");
  assert.equal(openJoin.data.avatarId, 7);
  assert.equal(openJoin.data.approvalStatus, "APPROVED");
  events.length = 0;

  session = makeSession({ _id: "room2", gamePin: "222222", joinMode: "targeted", targetedStudentIds: [ID_A] });
  const stranger = response();
  await joinSession(request({ gamePin: "222222", displayName: "Stranger", avatarId: 1 }, null, io), stranger);
  assert.equal(stranger.statusCode, 403);
  assert.equal(stranger.body.message, "You are not invited to this quiz");
  const uninvited = response();
  await joinSession(request({ gamePin: "222222", displayName: "Uninvited", avatarId: 1 }, { _id: ID_B, role: "student" }, io), uninvited);
  assert.equal(uninvited.statusCode, 403);
  assert.equal(uninvited.body.message, "You are not invited to this quiz");
  const invited = response();
  await joinSession(request({ gamePin: "222222", displayName: "Invited", avatarId: 4 }, { _id: ID_A, role: "student" }, io), invited);
  assert.equal(invited.statusCode, 201);
  assert.equal(created.at(-1).approvalStatus, "PENDING");
  assert.equal(created.at(-1).userId, ID_A);
  assert.equal(invited.body.accountId, ID_A);
  assert.equal(invited.body.participantId, "p2");
  assert.equal(session.pendingRequests.length, 1);
  assert.equal(String(session.pendingRequests[0].participantId), "p2");
  assert.equal(events.filter(event => event.name === "join-request").at(-1).target, "host:room2");
  assert.ok(saves.count >= 1);
  events.length = 0;

  session = makeSession({ _id: "room3", gamePin: "333333", joinMode: "open", joinLimit: 2 });
  count = 2;
  const full = response();
  await joinSession(request({ gamePin: "333333", displayName: "Late", avatarId: 2 }, null, io), full);
  assert.equal(full.statusCode, 403);
  assert.equal(full.body.message, "Room is full");
  count = 1;
  const within = response();
  await joinSession(request({ gamePin: "333333", displayName: "Early", avatarId: 2 }, null, io), within);
  assert.equal(within.statusCode, 201);
  events.length = 0;

  session = makeSession({ _id: "room4", gamePin: "444444", joinMode: "approval" });
  const pending = response();
  await joinSession(request({ gamePin: "444444", displayName: "Waiting", avatarId: 9 }, null, io), pending);
  assert.equal(pending.statusCode, 201);
  assert.equal(created.at(-1).approvalStatus, "PENDING");
  assert.equal(session.pendingRequests.length, 1);
  assert.equal(session.pendingRequests[0].displayName, "Waiting");
  assert.equal(events.find(event => event.name === "join-request").target, "host:room4");
  assert.equal(events.some(event => event.name === "player-approved"), false);
});

test("waiting-room decisions are keyed by participant id including guest requests", async t => {
  const session = {
    _id: "roomA", gamePin: "555555", status: "WAITING",
    pendingRequests: [
      { _id: "e1", userId: "student1", displayName: "Al", avatarId: 2, participantId: "pA" },
      { _id: "e2", userId: null, displayName: "Guest", avatarId: 1, participantId: "pB" }
    ],
    saved: 0,
    async save() { this.saved += 1; }
  };
  const players = { pA: { _id: "pA", sessionId: "roomA", displayName: "Al", avatarId: 2, totalScore: 0, approvalStatus: "PENDING", userId: "student1" }, pB: { _id: "pB", sessionId: "roomA", displayName: "Guest", avatarId: 1, totalScore: 0, approvalStatus: "PENDING", userId: null } };
  t.mock.method(QuizSession, "findOne", async () => session);
  t.mock.method(Participant, "findOneAndUpdate", (filter, update) => {
    const player = players[filter._id];
    if (player) Object.assign(player, update);
    return query(player || null);
  });
  const { events, io } = recorder();

  const approved = response();
  await approveStudent({ params: { sessionId: "roomA", userId: "pA" }, app: { get: () => io } }, approved);
  assert.equal(approved.statusCode, 200);
  assert.equal(approved.body.message, "Student approved");
  assert.equal(session.pendingRequests.length, 1);
  assert.equal(String(session.pendingRequests[0].participantId), "pB");
  assert.equal(players.pA.approvalStatus, "APPROVED");
  const userApproved = events.find(event => event.name === "join-approved");
  assert.equal(userApproved.target, "user:student1");
  assert.deepEqual(userApproved.data, { sessionId: "roomA", gamePin: "555555" });
  assert.equal(events.find(event => event.name === "join-decision").target, "player:roomA:pA");
  assert.equal(events.find(event => event.name === "player-approved").target, "session:roomA");
  assert.equal(events.find(event => event.name === "request-decided").target, "host:roomA");
  events.length = 0;

  const rejected = response();
  await rejectStudent({ params: { sessionId: "roomA", userId: "pB" }, app: { get: () => io } }, rejected);
  assert.equal(rejected.statusCode, 200);
  assert.equal(rejected.body.message, "Student rejected");
  assert.equal(session.pendingRequests.length, 0);
  assert.equal(players.pB.approvalStatus, "REJECTED");
  assert.equal(events.some(event => event.name === "join-approved"), false);
  assert.equal(events.find(event => event.name === "join-decision").target, "player:roomA:pB");
  assert.equal(events.find(event => event.name === "request-decided").target, "host:roomA");
  assert.ok(session.saved >= 2);
});

test("kicking removes the participant, clears the pending entry, and notifies the player", async t => {
  const session = { _id: "roomK", gamePin: "666666", status: "WAITING", pendingRequests: [{ participantId: "pK", userId: "student9", displayName: "Kick me" }], async save() {} };
  const participant = { _id: "pK", sessionId: "roomK", displayName: "Kick me", userId: "student9" };
  const deleted = [];
  t.mock.method(QuizSession, "findOne", async () => session);
  t.mock.method(Participant, "findOne", async () => participant);
  t.mock.method(Participant, "deleteOne", async filter => { deleted.push(filter); });
  const { events, io } = recorder();
  const res = response();
  await kickParticipant({ params: { sessionId: "roomK", participantId: "pK" }, app: { get: () => io } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.message, "Participant removed");
  assert.deepEqual(deleted, [{ _id: "pK" }]);
  assert.equal(session.pendingRequests.length, 0);
  const kicked = events.filter(event => event.name === "kicked");
  assert.deepEqual(kicked.map(event => event.target), ["user:student9", "player:roomK:pK"]);
  assert.equal(kicked[0].data.reason, "You were removed by the host");
  assert.equal(events.find(event => event.name === "player-removed").target, "host:roomK");
});

test("ending a waiting room closes it and clearing pending requests notifies both rooms", async t => {
  const session = { _id: "roomE", gamePin: "888888", status: "WAITING", pendingRequests: [{ participantId: "pE" }], async save() {} };
  t.mock.method(QuizSession, "findOne", async () => session);
  const { events, io } = recorder();
  const res = response();
  await endSession({ params: { sessionId: "roomE" }, app: { get: () => io } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { message: "Room ended" });
  assert.equal(session.status, "COMPLETED");
  assert.ok(session.endedAt instanceof Date);
  assert.equal(session.pendingRequests.length, 0);
  const errors = events.filter(event => event.name === "session-error");
  assert.deepEqual(errors.map(event => event.target).sort(), ["host:roomE", "session:roomE"]);
  assert.equal(errors[0].data.message, "The host ended this room.");
});

test("the waiting-room endpoint returns session mode fields plus approved participants and pending requests", async t => {
  const session = { _id: "roomW", gamePin: "777777", joinMode: "approval", joinLimit: 12, pendingRequests: [{ participantId: "pW", displayName: "Waiting", avatarId: 3 }] };
  let participantFilter = null;
  t.mock.method(QuizSession, "findById", async () => session);
  t.mock.method(Participant, "find", filter => { participantFilter = filter; return query([{ _id: "p1", displayName: "Al", avatarId: 2, userId: "student1", joinedAt: new Date(1000) }]); });
  const res = response();
  await waitingRoom({ params: { sessionId: "roomW" } }, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body.session, { _id: "roomW", gamePin: "777777", joinMode: "approval", joinLimit: 12 });
  assert.equal(res.body.participants[0].displayName, "Al");
  assert.equal(res.body.pendingRequests[0].participantId, "pW");
  assert.deepEqual(participantFilter.approvalStatus.$nin, ["PENDING", "REJECTED"]);
  assert.equal(participantFilter.sessionId, "roomW");
});
