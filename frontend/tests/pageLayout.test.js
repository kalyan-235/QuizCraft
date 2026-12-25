import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

test("home and admin builder present the correct navigation and import controls", async t => {
  const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  t.after(() => vite.close());
  const originalStorage = globalThis.localStorage;
  let user = null;
  globalThis.localStorage = { getItem: key => key === "quizcraft_user" ? JSON.stringify(user) : null };
  t.after(() => { if (originalStorage === undefined) delete globalThis.localStorage; else globalThis.localStorage = originalStorage; });

  const { AuthProvider } = await vite.ssrLoadModule("/src/context/AuthContext.jsx");
  const { default: Home } = await vite.ssrLoadModule("/src/pages/Home.jsx");
  const { default: QuizBuilder } = await vite.ssrLoadModule("/src/pages/QuizBuilder.jsx");
  const { default: HostQuiz, createHostedSession } = await vite.ssrLoadModule("/src/pages/HostQuiz.jsx");
  const { default: Layout } = await vite.ssrLoadModule("/src/components/Layout.jsx");
  const render = (Component, props) => renderToStaticMarkup(React.createElement(MemoryRouter, null,
    React.createElement(AuthProvider, null, React.createElement(Component, props))));

  const home = render(Home);
  assert.match(home, /href="\/join"[^>]*>Join a room/);
  assert.doesNotMatch(home, /HOW IT WORKS|LIVE LEARNING, MADE FUN|Three steps to get started/);
  assert.match(home, /href="\/login"/);
  assert.match(home, /class="user-chip">Guest<\/span>/);
  const guest = render(Layout, { role: "student", guestName: "Guest Player" });
  assert.match(guest, /class="user-chip">Guest Player/);
  assert.match(guest, /aria-label="student navigation"/);
  assert.match(guest, /aria-label="Home"[^>]*href="\/"/);
  assert.match(guest, /class="brand" href="\/"/);

  user = { name: "Registered Student", role: "student" };
  const student = render(Layout, { role: "student", guestName: "Nickname" });
  assert.match(student, /class="user-chip">Registered Student/);
  assert.match(student, /aria-label="Home"[^>]*href="\/student"/);

  user = { name: "Admin", role: "admin" };
  const builder = render(QuizBuilder);
  assert.doesNotMatch(builder, /Join a game/);
  assert.match(builder, /class="main-content dashboard-main builder-main"/);
  assert.match(builder, /Create a new quiz.*class="builder-details-grid".*Quiz title.*class="panel import-panel".*Import questions/);
  assert.match(builder, /Download template/);
  assert.match(builder, /Choose spreadsheets/);
  assert.match(builder, /Choose folder/);
  const hostSetup = render(HostQuiz);
  assert.match(hostSetup, /<input type="checkbox" checked=""\/><span><strong>Automatically advance questions<\/strong>/);
  assert.match(hostSetup, /Question advance<\/p><strong>Automatic<\/strong>/);

  const calls = [];
  let supported = false;
  const client = {
    async get(path) { calls.push(path); return { data: { features: { manualQuestionAdvance: supported } } }; },
    async post(path, body) { calls.push(path); return { data: { session: body } }; }
  };
  await assert.rejects(createHostedSession(client, { questionAdvanceMode: "manual" }), /latest backend/);
  assert.deepEqual(calls, ["/health"]);
  supported = true;
  await createHostedSession(client, { questionAdvanceMode: "manual" });
  assert.deepEqual(calls.slice(-2), ["/health", "/sessions/host-targeted"]);
  await createHostedSession(client, { questionAdvanceMode: "automatic" });
  assert.equal(calls.at(-1), "/sessions/host-targeted");
});
