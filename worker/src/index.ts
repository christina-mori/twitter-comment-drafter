import { requestModelJson, OpenAIRequestError } from "./openai.ts";
import { buildPrompt } from "./prompt.ts";
import { buildResponse } from "./response.ts";
import {
  parseModelDraft,
  shouldRefuseForThinContext,
  validateGenerateRequest,
  validateModelDraft
} from "./validation.ts";
import type {
  Env,
  ExecutionContextLike,
  GenerateCommentResponse
} from "./types.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
};

function jsonResponse(payload: GenerateCommentResponse | Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
      ...corsHeaders
    }
  });
}

function unauthorizedResponse(): Response {
  return jsonResponse(
    buildResponse("error", {
      errorMessage: "Unauthorized request."
    }),
    401
  );
}

function isAuthorized(request: Request, env: Env): boolean {
  const authorization = request.headers.get("Authorization");
  return authorization === `Bearer ${env.PLUGIN_BEARER_SECRET}`;
}

async function handleGenerateComment(request: Request, env: Env): Promise<Response> {
  if (!isAuthorized(request, env)) {
    return unauthorizedResponse();
  }

  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return jsonResponse(
      buildResponse("error", {
        errorMessage: "Request body 不是合法 JSON。"
      }),
      400
    );
  }

  const validation = validateGenerateRequest(parsedBody);
  if (!validation.ok) {
    return jsonResponse(
      buildResponse("error", {
        errorMessage: validation.error
      }),
      400
    );
  }

  const thinContextReason = shouldRefuseForThinContext(validation.value.post);
  if (thinContextReason) {
    return jsonResponse(
      buildResponse("refused", {
        refusalReason: thinContextReason,
        qualityFlags: ["insufficient_context"]
      })
    );
  }

  try {
    const modelText = await requestModelJson(
      env,
      validation.value,
      buildPrompt(validation.value)
    );
    const modelPayload = parseModelDraft(modelText);
    const response = validateModelDraft(modelPayload, validation.value);
    return jsonResponse(response);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return jsonResponse(
        buildResponse("error", {
          errorMessage: "模型返回了无法解析的 JSON。"
        }),
        502
      );
    }

    if (error instanceof OpenAIRequestError) {
      return jsonResponse(
        buildResponse("error", {
          errorMessage: `OpenAI 请求失败（${error.status}）。`
        }),
        502
      );
    }

    return jsonResponse(
      buildResponse("error", {
        errorMessage: error instanceof Error ? error.message : "未知错误。"
      }),
      500
    );
  }
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContextLike): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders
      });
    }

    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return jsonResponse({
        status: "ok",
        service: "twitter-comment-drafter-worker"
      });
    }

    if (request.method === "POST" && url.pathname === "/generate-comment") {
      return handleGenerateComment(request, env);
    }

    return jsonResponse(
      buildResponse("error", {
        errorMessage: "Not found."
      }),
      404
    );
  }
};
