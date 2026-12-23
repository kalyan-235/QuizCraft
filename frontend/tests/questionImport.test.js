import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

test("imports CSV questions and reports invalid rows without returning partial results", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { importQuestionFiles } = await vite.ssrLoadModule("/src/services/questionImport.js");
  const file = (name, contents) => ({ name, size: contents.length, text: async () => contents });
  const header = "Question,Option A,Option B,Option C,Option D,Correct Answer,Image URL,Points";
  const good = file("quiz.csv", `${header}\n"Question, one",a,b,c,d,B,,1500`);
  const rows = await importQuestionFiles([good]);
  assert.deepEqual(rows, [{ text: "Question, one", options: ["a", "b", "c", "d"], correctIndex: 1, imageUrl: "", points: 1500 }]);
  await assert.rejects(importQuestionFiles([good, file("bad.csv", `${header}\nQuestion,a,b,c,d,E,,1000`)]), /bad\.csv, row 2: Correct Answer/);
  await assert.rejects(importQuestionFiles([file("missing.csv", `${header}\nQuestion,a,,c,d,B,,1000`)]), /row 2: missing Option B.*'==/);
  await assert.rejects(importQuestionFiles([file("bad.csv", "Question,Option A\nQ,A")]), /missing columns/);
  await assert.rejects(importQuestionFiles([file("old.xls", "")]), /only \.xlsx and \.csv/);
});

test("guest history is local, idempotent and not used for signed-in players", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const { readGuestResults, saveGuestResult } = await vite.ssrLoadModule("/src/services/guestResults.js");
  const original = globalThis.localStorage;
  const store = new Map();
  globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  t.after(() => { if (original === undefined) delete globalThis.localStorage; else globalThis.localStorage = original; });
  const player = { sessionId: "room", participantId: "p1", gamePin: "123456", accountId: null };
  const rows = [{ participantId: "p1", rank: 2, totalScore: 500 }];
  saveGuestResult(player, rows, 1000);
  saveGuestResult(player, rows, 1000);
  saveGuestResult({ ...player, accountId: "student" }, rows, 1000);
  assert.deepEqual(readGuestResults(), [{ sessionId: "room", participantId: "p1", title: "Quiz · PIN 123456", completedAt: 1000, score: 500, rank: 2 }]);
  assert.throws(() => saveGuestResult(player, [], 1000), /score was not found/);
});
