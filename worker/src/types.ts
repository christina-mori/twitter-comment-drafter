export type TonePreference = "safe" | "sharp";
export type CandidateId = "praise_resonate" | "new_angle" | "light_add_or_ask";
export type DraftStatus = "ok" | "refused" | "error";

export interface Env {
  OPENAI_API_KEY: string;
  OPENAI_BASE_URL?: string;
  OPENAI_MODEL?: string;
  PLUGIN_BEARER_SECRET: string;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

export interface PostInput {
  url: string;
  authorHandle: string;
  authorName: string | null;
  text: string;
  quotedText: string | null;
  mediaSummary: string | null;
  replyContext: string | null;
  visualContext: string | null;
  visualUrls: string[];
}

export interface DraftPreferences {
  alwaysQuestion: boolean;
  tone: TonePreference;
  useVisualContext: boolean;
}

export interface GenerateCommentRequest {
  post: PostInput;
  preferences: DraftPreferences;
}

export interface CandidateResult {
  id: CandidateId;
  angle: string;
  text: string;
}

export interface GenerateCommentResponse {
  status: DraftStatus;
  postSummary: string | null;
  candidates: CandidateResult[];
  qualityFlags: string[];
  refusalReason: string | null;
  errorMessage?: string;
}

export interface ModelDraftPayload {
  status: "ok" | "refused";
  postSummary: string | null;
  candidates?: Partial<Record<CandidateId, string>>;
  qualityFlags?: string[];
  refusalReason?: string | null;
}
