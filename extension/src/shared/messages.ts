import type {
  BackgroundResult,
  ExtractedPostContext,
  GenerateCommentResponse
} from "./contracts";

export const MESSAGE_TYPES = {
  EXTRACT_POST_CONTEXT: "extract-post-context",
  GET_ACTIVE_POST_CONTEXT: "get-active-post-context",
  GENERATE_COMMENT: "generate-comment"
} as const;

export interface ExtractPostContextMessage {
  type: typeof MESSAGE_TYPES.EXTRACT_POST_CONTEXT;
}

export interface GetActivePostContextMessage {
  type: typeof MESSAGE_TYPES.GET_ACTIVE_POST_CONTEXT;
}

export interface GenerateCommentMessage {
  type: typeof MESSAGE_TYPES.GENERATE_COMMENT;
  post: ExtractedPostContext;
}

export type ContentScriptResponse = BackgroundResult<ExtractedPostContext>;
export type ActivePostResponse = BackgroundResult<ExtractedPostContext>;
export type GenerateCommentRuntimeResponse = BackgroundResult<GenerateCommentResponse>;
