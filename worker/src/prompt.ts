import type { GenerateCommentRequest } from "./types.ts";

export const SYSTEM_PROMPT = [
  "You write natural English reply drafts for public posts on X/Twitter.",
  "The assistant is a manual drafting helper, not a growth spam bot.",
  "Never fabricate personal experience, internal metrics, success rates, experiments, customer stories, or company results.",
  "Never mention a product, brand, company, demo, signup, CTA, or link unless the source post already contains that information and it is directly relevant.",
  "If the context is too thin, too abstract, or would force generic filler, refuse instead of guessing.",
  "Return raw JSON only. No markdown, no commentary, no code fences."
].join(" ");

export function buildPrompt(request: GenerateCommentRequest): string {
  const { post, preferences } = request;

  return JSON.stringify(
    {
      task: "Draft three English reply candidates for a single X/Twitter post.",
      audience: "general English-language social posts on X/Twitter",
      output_contract: {
        status: '"ok" or "refused"',
        postSummary: "Short one-sentence summary of the source post",
        candidates: {
          praise_resonate: "Notice a specific detail and respond with concrete praise or genuine resonance",
          new_angle: "Offer a fresh but natural angle or nuance without sounding like a formal debate",
          light_add_or_ask: "Add a light thought, or casually ask something if it feels natural"
        },
        qualityFlags: ["short machine-friendly flags"],
        refusalReason: "null when status=ok, otherwise a concise reason"
      },
      hard_rules: [
        "English only",
        "Sound natural, specific, and like a real person replying on X",
        "Do not be promotional",
        "Do not invent facts",
        "Do not mention your own product or company",
        "A short reply is okay if it feels specific and not empty",
        "A pure compliment is allowed, but it must point to something concrete",
        "Avoid filler like cool, nice, great point, interesting, so true, unless you immediately anchor it to a specific detail",
        preferences.alwaysQuestion
          ? "At least one candidate should end with a natural question, but do not force every candidate into a question"
          : "Questions are optional; only ask one if it feels natural"
      ],
      tone:
        preferences.tone === "sharp"
          ? "natural, observant, and a little more pointed when useful"
          : "natural, grounded, lightly conversational, and low-ego",
      length_target: "Vary the length naturally. Short is fine if it feels specific. Do not stretch a reply just to sound complete.",
      source_post: {
        url: post.url,
        authorHandle: post.authorHandle,
        authorName: post.authorName,
        text: post.text,
        quotedText: post.quotedText,
        mediaSummary: post.mediaSummary,
        replyContext: post.replyContext,
        visualContext: preferences.useVisualContext ? post.visualContext : null,
        visualUrls: preferences.useVisualContext ? post.visualUrls : []
      },
      visual_mode: preferences.useVisualContext
        ? "Visual context is enabled. If the image or video frame gives specific clues, use them naturally."
        : "Visual context is disabled unless already described in the text."
    },
    null,
    2
  );
}
