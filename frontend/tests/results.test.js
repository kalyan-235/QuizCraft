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
  assert.equal((html.match(/class="winner /g) || []).length, 3);
  assert.match(html, /#4 Dev \(you\)/);
});

test("question results show correct, wrong and unanswered players", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { default: QuestionResults } = await vite.ssrLoadModule("/src/components/QuestionResults.jsx");
  const results = {
    index: 0, correctIndex: 1,
    answers: [
      { participantId: "1", displayName: "Alice", result: "CORRECT", score: 100 },
      { participantId: "2", displayName: "Bob", result: "WRONG", score: 0 },
      { participantId: "3", displayName: "Cara", result: "NO_ANSWER", score: 0 }
    ]
  };
  const html = renderToStaticMarkup(React.createElement(QuestionResults, { results }));
  assert.match(html, /Correct answer: B/);
  assert.match(html, /Correct · 100 pts/);
  assert.match(html, /Wrong/);
  assert.match(html, /No answer/);
});
