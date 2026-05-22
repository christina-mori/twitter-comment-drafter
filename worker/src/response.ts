import type {
  CandidateId,
  CandidateResult,
  DraftStatus,
  GenerateCommentResponse
} from "./types";

const angleById: Record<CandidateId, string> = {
  praise_resonate: "具体赞美 / 共鸣",
  new_angle: "新视角",
  light_add_or_ask: "轻补充 / 随手问题"
};

export const candidateOrder: CandidateId[] = ["praise_resonate", "new_angle", "light_add_or_ask"];

export function emptyCandidates(): CandidateResult[] {
  return candidateOrder.map((id) => ({
    id,
    angle: angleById[id],
    text: ""
  }));
}

export function buildCandidates(candidateMap: Record<CandidateId, string>): CandidateResult[] {
  return candidateOrder.map((id) => ({
    id,
    angle: angleById[id],
    text: candidateMap[id]
  }));
}

export function buildResponse(
  status: DraftStatus,
  input: Partial<GenerateCommentResponse>
): GenerateCommentResponse {
  return {
    status,
    postSummary: input.postSummary ?? null,
    candidates: input.candidates ?? emptyCandidates(),
    qualityFlags: input.qualityFlags ?? [],
    refusalReason: input.refusalReason ?? null,
    errorMessage: input.errorMessage
  };
}
