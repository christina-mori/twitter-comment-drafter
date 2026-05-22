import test from "node:test";
import assert from "node:assert/strict";

import { buildPrompt } from "../src/prompt.ts";
import { shouldRefuseForThinContext, validateModelDraft } from "../src/validation.ts";
import type { GenerateCommentRequest, ModelDraftPayload } from "../src/types.ts";

const baseRequest: GenerateCommentRequest = {
  post: {
    url: "https://x.com/someone/status/123",
    authorHandle: "@someone",
    authorName: "Someone",
    text: "Agent reliability still breaks down when a workflow needs retries, tool switching, and human checkpoints across long tasks.",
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
};

test("thin context gets refused early", () => {
  const refusal = shouldRefuseForThinContext({
    ...baseRequest.post,
    text: "cool"
  });

  assert.equal(typeof refusal, "string");
});

test("prompt repeats the non-promotional rule", () => {
  const prompt = buildPrompt(baseRequest);
  assert.match(prompt, /Do not be promotional/i);
  assert.match(prompt, /At least one candidate should end with a natural question/i);
  assert.match(prompt, /general English-language social posts/i);
});

test("duplicate candidates are refused", () => {
  const payload: ModelDraftPayload = {
    status: "ok",
    postSummary: "Reliability is still the hard part of agent systems.",
    candidates: {
      praise_resonate:
        "Totally agree that reliability is still the bottleneck. Retries help, but the real unlock is better recovery state between tool hops. Where does your stack usually fail first?",
      new_angle:
        "Totally agree that reliability is still the bottleneck. Retries help, but the real unlock is better recovery state between tool hops. Where does your stack usually fail first?",
      light_add_or_ask:
        "The fragile part often seems less about raw model quality and more about state handoff between steps. Which transition in the workflow breaks most often for you?"
    },
    qualityFlags: [],
    refusalReason: null
  };

  const response = validateModelDraft(payload, baseRequest);
  assert.equal(response.status, "refused");
  assert.match(response.refusalReason || "", /太像/i);
});

test("well-formed model payload is accepted", () => {
  const payload: ModelDraftPayload = {
    status: "ok",
    postSummary: "The post argues production agents still fail under complex workflow pressure.",
    candidates: {
      praise_resonate:
        "That handoff point is exactly what makes the whole thing feel fragile. The post does a good job naming the pain without oversimplifying it. Which transition breaks first in your stack?",
      new_angle:
        "I’d nudge the framing a bit: a lot of what looks like model weakness is really state-management debt between steps. Is the bigger issue planning, execution, or recovery in practice?",
      light_add_or_ask:
        "The retry path is where these systems usually stop feeling magical and start feeling brittle. Curious whether your worst failures come from tool switching or from handoffs back to people?"
    },
    qualityFlags: ["model_ok"],
    refusalReason: null
  };

  const response = validateModelDraft(payload, baseRequest);
  assert.equal(response.status, "ok");
  assert.equal(response.candidates.length, 3);
});

test("visual context can prevent thin-post refusal", () => {
  const refusal = shouldRefuseForThinContext({
    ...baseRequest.post,
    text: "soft",
    visualContext: "A moonlit skyline with a soft blue glow and layered cloud texture.",
    visualUrls: ["https://example.com/moon.png"]
  });

  assert.equal(refusal, null);
});
