import test from "node:test";
import assert from "node:assert/strict";

import worker from "../src/index.ts";
import type { Env } from "../src/types.ts";

const env: Env = {
  OPENAI_API_KEY: "test-key",
  OPENAI_MODEL: "gpt-5.4",
  PLUGIN_BEARER_SECRET: "plugin-secret"
};

const ctx = {
  waitUntil(_promise: Promise<unknown>) {}
};

test("health endpoint returns ok", async () => {
  const response = await worker.fetch(
    new Request("https://example.com/health"),
    env,
    ctx
  );

  assert.equal(response.status, 200);
  const payload = (await response.json()) as { status: string };
  assert.equal(payload.status, "ok");
});

test("unauthorized generate endpoint returns 401", async () => {
  const response = await worker.fetch(
    new Request("https://example.com/generate-comment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({})
    }),
    env,
    ctx
  );

  assert.equal(response.status, 401);
});

test("thin context request is refused before model call", async () => {
  const response = await worker.fetch(
    new Request("https://example.com/generate-comment", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer plugin-secret"
      },
      body: JSON.stringify({
        post: {
          url: "https://x.com/a/status/1",
          authorHandle: "@a",
          authorName: "A",
          text: "cool",
          quotedText: null,
          mediaSummary: null,
          replyContext: null,
          visualContext: null,
          visualUrls: []
        },
        preferences: {
          alwaysQuestion: true,
          tone: "safe",
          useVisualContext: false
        }
      })
    }),
    env,
    ctx
  );

  assert.equal(response.status, 200);
  const payload = (await response.json()) as { status: string; refusalReason: string };
  assert.equal(payload.status, "refused");
  assert.match(payload.refusalReason, /信息太少|上下文|简短/);
});
