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
  const render = Component => renderToStaticMarkup(React.createElement(MemoryRouter, null,
    React.createElement(AuthProvider, null, React.createElement(Component))));

  const home = render(Home);
  assert.match(home, /href="\/join"[^>]*>Join a room/);
  assert.doesNotMatch(home, /HOW IT WORKS|LIVE LEARNING, MADE FUN|Three steps to get started/);
  assert.match(home, /href="\/login"/);

  user = { name: "Admin", role: "admin" };
  const builder = render(QuizBuilder);
  assert.doesNotMatch(builder, /Join a game/);
  assert.match(builder, /class="main-content dashboard-main builder-main"/);
  assert.match(builder, /Create a new quiz.*class="builder-details-grid".*Quiz title.*class="panel import-panel".*Import questions/);
  assert.match(builder, /Download template/);
  assert.match(builder, /Choose spreadsheets/);
  assert.match(builder, /Choose folder/);
});
