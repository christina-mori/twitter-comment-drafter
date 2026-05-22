import { buildCandidates, buildResponse } from "./response.ts";
import type {
  CandidateId,
  GenerateCommentRequest,
  GenerateCommentResponse,
  ModelDraftPayload,
  PostInput
} from "./types.ts";

const forbiddenPatterns = [
  /\b(dm me|book a demo|try our|try my|sign up|check out our|learn more at)\b/i,
  /\b(customer|client|case study|roi|revenue)\b/i,
  /\b\d{1,3}%\b/,
  /\b(we|our)\s+(built|build|measured|found|saw|shipped|agent|product|tool|team)\b/i,
  /\bI\s+(built|measured|found|tested|saw)\b/i,
  /https?:\/\//i
];

function normalizeWhitespace(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function normalizeHandle(value: string): string {
  const trimmed = normalizeWhitespace(value);
  return trimmed.startsWith("@") ? trimmed : `@${trimmed.replace(/^@+/, "")}`;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizePost(post: PostInput): PostInput {
  return {
    url: normalizeWhitespace(post.url),
    authorHandle: normalizeHandle(post.authorHandle || "@unknown"),
    authorName: normalizeWhitespace(post.authorName) || null,
    text: normalizeWhitespace(post.text),
    quotedText: normalizeWhitespace(post.quotedText) || null,
    mediaSummary: normalizeWhitespace(post.mediaSummary) || null,
    replyContext: normalizeWhitespace(post.replyContext) || null,
    visualContext: normalizeWhitespace(post.visualContext) || null,
    visualUrls: Array.isArray(post.visualUrls)
      ? post.visualUrls
          .map((value) => normalizeWhitespace(typeof value === "string" ? value : ""))
          .filter(Boolean)
          .slice(0, 3)
      : []
  };
}

export function validateGenerateRequest(body: unknown):
  | { ok: true; value: GenerateCommentRequest }
  | { ok: false; error: string } {
  if (!isObject(body)) {
    return { ok: false, error: "Request body 必须是 JSON 对象。" };
  }

  const post = body.post;
  const preferences = body.preferences;

  if (!isObject(post) || !isObject(preferences)) {
    return { ok: false, error: "缺少 post 或 preferences。" };
  }

  if (typeof post.url !== "string" || typeof post.text !== "string" || typeof post.authorHandle !== "string") {
    return { ok: false, error: "post.url、post.text、post.authorHandle 都必须是字符串。" };
  }

  if (typeof preferences.alwaysQuestion !== "boolean") {
    return { ok: false, error: "preferences.alwaysQuestion 必须是布尔值。" };
  }

  if (preferences.tone !== "safe" && preferences.tone !== "sharp") {
    return { ok: false, error: "preferences.tone 必须是 safe 或 sharp。" };
  }

  const normalized = normalizePost({
    url: post.url,
    authorHandle: post.authorHandle,
    authorName: typeof post.authorName === "string" ? post.authorName : null,
    text: post.text,
    quotedText: typeof post.quotedText === "string" ? post.quotedText : null,
    mediaSummary: typeof post.mediaSummary === "string" ? post.mediaSummary : null,
    replyContext: typeof post.replyContext === "string" ? post.replyContext : null,
    visualContext: typeof post.visualContext === "string" ? post.visualContext : null,
    visualUrls: Array.isArray(post.visualUrls) ? post.visualUrls : []
  });

  if (!normalized.url || !normalized.text) {
    return { ok: false, error: "帖子链接和正文都不能为空。" };
  }

  return {
    ok: true,
    value: {
      post: normalized,
      preferences: {
        alwaysQuestion: preferences.alwaysQuestion,
        tone: preferences.tone,
        useVisualContext: Boolean(preferences.useVisualContext)
      }
    }
  };
}

export function shouldRefuseForThinContext(post: PostInput): string | null {
  const tokenCount = post.text.split(/\s+/).filter(Boolean).length;
  const hasVisualFallback = Boolean(
    post.visualContext || post.mediaSummary || post.visualUrls.length
  );

  if (!hasVisualFallback && (post.text.length < 18 || tokenCount < 3)) {
    return "主帖信息太少，强行评论更像模板化空话。";
  }

  if (!hasVisualFallback && /^(gm|gn|lol|lfg|same|cool|nice|interesting)\W*$/i.test(post.text)) {
    return "主帖本身过于简短，暂时没有足够上下文写出有价值的评论。";
  }

  return null;
}

function sanitizeModelText(value: string): string {
  return normalizeWhitespace(value.replace(/^["'`]+|["'`]+$/g, ""));
}

function stripCodeFence(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  }

  return trimmed;
}

export function parseModelDraft(rawOutput: string): ModelDraftPayload {
  const payload = JSON.parse(stripCodeFence(rawOutput)) as ModelDraftPayload;
  return payload;
}

function buildNormalizedCandidateMap(payload: ModelDraftPayload): Record<CandidateId, string> | null {
  if (!payload.candidates) {
    return null;
  }

  const candidateMap: Partial<Record<CandidateId, string>> = {};
  for (const id of ["praise_resonate", "new_angle", "light_add_or_ask"] as CandidateId[]) {
    const value = payload.candidates[id];
    if (typeof value !== "string") {
      return null;
    }

    candidateMap[id] = sanitizeModelText(value);
  }

  return candidateMap as Record<CandidateId, string>;
}

function lexicalOverlap(left: string, right: string): number {
  const leftTokens = new Set(left.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));
  const rightTokens = new Set(right.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean));

  const union = new Set([...leftTokens, ...rightTokens]);
  if (union.size === 0) {
    return 1;
  }

  let intersection = 0;
  for (const token of union) {
    if (leftTokens.has(token) && rightTokens.has(token)) {
      intersection += 1;
    }
  }

  return intersection / union.size;
}

function firstForbiddenReason(text: string): string | null {
  if (text.length < 28) {
    return "候选评论太短，而且还不够具体。";
  }

  if (text.length > 260) {
    return "候选评论太长，不适合做早期互动回复。";
  }

  for (const pattern of forbiddenPatterns) {
    if (pattern.test(text)) {
      return "候选评论带了营销感、虚构经历或外链式表达。";
    }
  }

  return null;
}

export function validateModelDraft(
  payload: ModelDraftPayload,
  request: GenerateCommentRequest
): GenerateCommentResponse {
  const postSummary = sanitizeModelText(payload.postSummary || "") || null;
  const qualityFlags = Array.isArray(payload.qualityFlags)
    ? payload.qualityFlags.map((flag) => sanitizeModelText(String(flag))).filter(Boolean)
    : [];

  if (payload.status === "refused") {
    return buildResponse("refused", {
      postSummary,
      qualityFlags,
      refusalReason:
        sanitizeModelText(payload.refusalReason || "") ||
        "上下文太薄，暂时不建议生成评论。"
    });
  }

  const candidates = buildNormalizedCandidateMap(payload);
  if (!candidates) {
    return buildResponse("refused", {
      postSummary,
      qualityFlags: [...qualityFlags, "invalid_candidate_shape"],
      refusalReason: "模型没有按约定返回三条候选评论。"
    });
  }

  const texts = Object.values(candidates);
  for (const text of texts) {
    const reason = firstForbiddenReason(text);
    if (reason) {
      return buildResponse("refused", {
        postSummary,
        qualityFlags: [...qualityFlags, "server_quality_reject"],
        refusalReason: reason
      });
    }
  }

  if (request.preferences.alwaysQuestion) {
    const hasQuestionCandidate = texts.some((text) => text.endsWith("?"));
    if (!hasQuestionCandidate) {
      return buildResponse("refused", {
        postSummary,
        qualityFlags: [...qualityFlags, "missing_any_question"],
        refusalReason: "你打开了问题结尾偏好，但三条候选里没有一条自然地问出来。"
      });
    }
  }

  for (let index = 0; index < texts.length; index += 1) {
    for (let compare = index + 1; compare < texts.length; compare += 1) {
      if (lexicalOverlap(texts[index], texts[compare]) > 0.74) {
        return buildResponse("refused", {
          postSummary,
          qualityFlags: [...qualityFlags, "near_duplicate_candidates"],
          refusalReason: "三条候选评论太像了，不够像不同角度。"
        });
      }
    }
  }

  return buildResponse("ok", {
    postSummary,
    qualityFlags,
    candidates: buildCandidates(candidates)
  });
}
