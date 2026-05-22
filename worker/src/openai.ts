import { SYSTEM_PROMPT } from "./prompt.ts";
import type { Env, GenerateCommentRequest } from "./types.ts";

export class OpenAIRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function extractOutputText(payload: Record<string, unknown>): string {
  const directText = payload.output_text;
  if (typeof directText === "string" && directText.trim()) {
    return directText.trim();
  }

  const output = Array.isArray(payload.output) ? payload.output : [];
  const pieces: string[] = [];

  for (const item of output) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const content = Array.isArray((item as { content?: unknown[] }).content)
      ? (item as { content: unknown[] }).content
      : [];

    for (const contentItem of content) {
      if (!contentItem || typeof contentItem !== "object") {
        continue;
      }

      const record = contentItem as { type?: unknown; text?: unknown };
      if ((record.type === "output_text" || record.type === "text") && typeof record.text === "string") {
        pieces.push(record.text);
      }
    }
  }

  return pieces.join("\n").trim();
}

function resolveResponsesEndpoint(baseUrl: string | undefined): string {
  const normalized = (baseUrl || "https://api.openai.com")
    .trim()
    .replace(/\/+$/, "");

  if (normalized.endsWith("/v1/responses")) {
    return normalized;
  }

  if (normalized.endsWith("/v1")) {
    return `${normalized}/responses`;
  }

  return `${normalized}/v1/responses`;
}

export async function requestModelJson(
  env: Env,
  request: GenerateCommentRequest,
  prompt: string
): Promise<string> {
  const imageItems =
    request.preferences.useVisualContext && request.post.visualUrls.length > 0
      ? request.post.visualUrls.map((imageUrl) => ({
          type: "input_image",
          image_url: imageUrl,
          detail: "low"
        }))
      : [];

  const inputPayload =
    imageItems.length > 0
      ? [
          {
            role: "user",
            content: [{ type: "input_text", text: prompt }, ...imageItems]
          }
        ]
      : prompt;

  const response = await fetch(resolveResponsesEndpoint(env.OPENAI_BASE_URL), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: env.OPENAI_MODEL || "gpt-5.4",
      instructions: SYSTEM_PROMPT,
      input: inputPayload,
      store: false,
      temperature: 1,
      max_output_tokens: 900
    })
  });

  if (!response.ok) {
    throw new OpenAIRequestError(
      response.status,
      await response.text()
    );
  }

  const payload = (await response.json()) as Record<string, unknown>;
  const outputText = extractOutputText(payload);

  if (!outputText) {
    throw new Error("OpenAI response did not include text output.");
  }

  return outputText;
}
