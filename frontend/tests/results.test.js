import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("final ranking highlights the player and separates the top three", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: Leaderboard } = await vite.ssrLoadModule("/src/components/Leaderboard.jsx");
  const rows = ["Alice", "Bob", "Cara", "Dev"].map((displayName, i) => ({
    participantId: `p${i + 1}`, displayName, rank: i + 1, totalScore: 400 - i * 100
  }));
  const html = renderToStaticMarkup(React.createElement(Leaderboard, { rows, participantId: "p4", final: true }));
  assert.match(html, /Your position: #4/);
  assert.equal((html.match(/class="podium-card /g) || []).length, 3);
  assert.match(html, /Congratulations, Alice!/);
  assert.match(html, /Dev \(you\)/);
});

test("question results show anonymous option counts and the correct answer", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: QuestionResults } = await vite.ssrLoadModule("/src/components/QuestionResults.jsx");
  const results = {
    index: 0, total: 2, correctIndex: 1, options: ["Alpha", "Beta", "Gamma", "Delta"],
    counts: [2, 1, 0, 0], revealEndsAt: Date.now() + 5000
  };
  const html = renderToStaticMarkup(React.createElement(QuestionResults, { results }));
  assert.match(html, /Alpha/);
  assert.match(html, /Option A, 2 answers/);
  assert.match(html, /Option B, 1 answer, 33\.3% of answers, correct answer/);
  assert.match(html, /Option C, 0 answers/);
  assert.equal((html.match(/result-bar-track/g) || []).length, 4);
  assert.doesNotMatch(html, /Alice|Bob|Cara/);
  const manual = renderToStaticMarkup(React.createElement(QuestionResults, { results: { ...results, revealEndsAt: null } }));
  assert.match(manual, /Waiting for the host to continue/);
  assert.doesNotMatch(manual, /Next question.*seconds|class="timer"/);
});

test("result bar heights use only submitted answers as the 100% total", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: QuestionResults } = await vite.ssrLoadModule("/src/components/QuestionResults.jsx");
  const results = { index: 0, total: 1, correctIndex: 0, options: ["A", "B", "C", "D"], revealEndsAt: null };
  for (const [counts, expected] of [
    [[1, 1, 0, 0], [50, 50, 0, 0]],
    [[10, 15, 5, 20], [20, 30, 10, 40]],
    [[10, 15, 5, 10], [25, 37.5, 12.5, 25]],
    [[0, 0, 0, 0], [0, 0, 0, 0]]
  ]) {
    const html = renderToStaticMarkup(React.createElement(QuestionResults, { results: { ...results, counts } }));
    const heights = [...html.matchAll(/class="result-bar option-[^"]+" style="height:([^%]+)%"/g)].map(match => Number(match[1]));
    assert.deepEqual(heights, expected);
  }
});

test("host sees the question and all options without answer buttons", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { HostQuestion } = await vite.ssrLoadModule("/src/pages/Host.jsx");
  const question = { index: 0, total: 2, text: "Question text", timeLimit: 20, options: ["Red answer", "Blue answer", "Yellow answer", "Green answer"] };
  const html = renderToStaticMarkup(React.createElement(HostQuestion, { question }));
  assert.match(html, /Question text/);
  for (const option of question.options) assert.ok(html.includes(option));
  assert.equal((html.match(/role="listitem"/g) || []).length, 4);
  assert.doesNotMatch(html, /<button/);
});

test("live scoreboard shows cumulative score and points from the last question", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: Leaderboard } = await vite.ssrLoadModule("/src/components/Leaderboard.jsx");
  const rows = [{ participantId: "p1", displayName: "Alice", avatarId: 23, rank: 1, totalScore: 1500, pointsEarned: 700 }];
  const html = renderToStaticMarkup(React.createElement(Leaderboard, { rows, participantId: "p1" }));
  assert.match(html, /Alice \(you\)/);
  assert.match(html, /1500 pts/);
  assert.match(html, /\+700 this question/);
});

test("questions show personal scores and the nearest player with a higher score", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { ActiveQuestion } = await vite.ssrLoadModule("/src/pages/Play.jsx");
  const question = { index: 1, total: 3, text: "Next question", options: ["One", "Two", "Three", "Four"] };
  const leaderboard = [
    { participantId: "p1", displayName: "Alice", rank: 1, totalScore: 1000, pointsEarned: 500 },
    { participantId: "p2", displayName: "Bob", rank: 2, totalScore: 600, pointsEarned: 300 },
    { participantId: "p3", displayName: "Cara", rank: 3, totalScore: 600, pointsEarned: 300 },
    { participantId: "p4", displayName: "Dev", rank: 4, totalScore: 200, pointsEarned: 100 }
  ];
  const props = { question, selected: null, seconds: 10, answer: () => {}, feedback: "", leaderboard, participantId: "p4", displayName: "Dev", avatarId: 3 };
  const render = overrides => renderToStaticMarkup(React.createElement(ActiveQuestion, { ...props, ...overrides }));
  const active = render({});
  assert.match(active, /Next question/);
  assert.match(active, /Dev/);
  assert.match(active, /200 pts/);
  assert.match(active, /Just ahead: <strong>Cara<\/strong> · 600 pts/);
  assert.doesNotMatch(active, /Scoreboard|Alice|Bob|1000 pts/);
  const tied = render({ participantId: "p3", displayName: "Cara" });
  assert.match(tied, /Just ahead: <strong>Alice<\/strong> · 1000 pts/);
  assert.doesNotMatch(tied, /Bob|Dev/);
  const leader = render({ participantId: "p1", displayName: "Alice" });
  assert.match(leader, /No player has a higher score/);
  assert.doesNotMatch(leader, /Bob|Cara|Dev/);
  const firstQuestion = render({ question: { ...question, index: 0 }, leaderboard: [] });
  assert.match(firstQuestion, /Dev/);
  assert.match(firstQuestion, /0 pts/);
  assert.match(firstQuestion, /Everyone starts with 0 points/);
  const unavailable = render({ leaderboard: [] });
  assert.match(unavailable, /Unavailable/);
  assert.match(unavailable, /Previous scores are unavailable/);
  const results = { index: 1, total: 3, options: question.options, counts: [1, 1, 0, 0], correctIndex: 0, revealEndsAt: Date.now() + 5000 };
  const reveal = renderToStaticMarkup(React.createElement(ActiveQuestion, { ...props, results, revealedSelection: 0 }));
  assert.match(reveal, /Answers by option/);
  assert.match(reveal, /Scoreboard/);
  assert.match(reveal, /Alice/);
  assert.match(reveal, /Bob/);
  assert.match(reveal, /Cara/);
  assert.match(reveal, /Dev \(you\)/);
  assert.match(reveal, /1000 pts/);
  assert.match(reveal, /600 pts/);
});

test("personal answer feedback reflects the confirmed answer and awarded points", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: AnswerResult } = await vite.ssrLoadModule("/src/components/AnswerResult.jsx");
  const render = (selectedIndex, pointsEarned) => renderToStaticMarkup(React.createElement(AnswerResult, { selectedIndex, correctIndex: 1, pointsEarned }));
  assert.match(render(1, 750), /Correct!/);
  assert.match(render(1, 750), /\+750 points/);
  assert.match(render(0, 0), /Incorrect/);
  assert.match(render(null, 0), /No answer/);
  assert.match(render(undefined), /Checking your answer/);
});

test("avatar selection has 24 distinct choices and supports legacy players", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: Avatar, avatarChoices } = await vite.ssrLoadModule("/src/components/Avatar.jsx");
  assert.equal(new Set(avatarChoices.map(avatar => avatar.id)).size, 24);
  assert.match(renderToStaticMarkup(React.createElement(Avatar)), /<svg/);
});
