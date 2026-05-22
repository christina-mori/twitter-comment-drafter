export type TonePreference = "safe" | "sharp";
export type CandidateId = "praise_resonate" | "new_angle" | "light_add_or_ask";
export type DraftStatus = "ok" | "refused" | "error";

export interface ExtractedPostContext {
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
  post: ExtractedPostContext;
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

export interface AppSettings {
  backendUrl: string;
  rememberSecret: boolean;
  alwaysQuestion: boolean;
  tone: TonePreference;
  useVisualContext: boolean;
  secret: string;
  hasSecret: boolean;
  storageLocation: "local" | "session" | "none";
}

export interface BackgroundResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

export const CANDIDATE_ORDER: CandidateResult[] = [
  { id: "praise_resonate", angle: "具体赞美 / 共鸣", text: "" },
  { id: "new_angle", angle: "新视角", text: "" },
  { id: "light_add_or_ask", angle: "轻补充 / 随手问题", text: "" }
];
