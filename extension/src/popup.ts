import type {
  AppSettings,
  CandidateResult,
  ExtractedPostContext,
  GenerateCommentResponse
} from "./shared/contracts";
import type {
  ActivePostResponse,
  GenerateCommentRuntimeResponse
} from "./shared/messages";
import { MESSAGE_TYPES } from "./shared/messages";
import { loadSettings, saveSettings } from "./shared/storage";
import { escapeHtml, truncateText } from "./shared/strings";

const statusPill = document.querySelector("#status-pill") as HTMLSpanElement;
const statusCopy = document.querySelector("#status-copy") as HTMLParagraphElement;
const summaryMeta = document.querySelector("#summary-meta") as HTMLParagraphElement;
const summaryText = document.querySelector("#summary-text") as HTMLParagraphElement;
const configBanner = document.querySelector("#config-banner") as HTMLElement;
const configCopy = document.querySelector("#config-copy") as HTMLParagraphElement;
const generateButton = document.querySelector("#generate-button") as HTMLButtonElement;
const resultsBlock = document.querySelector("#results-block") as HTMLElement;
const visualToggle = document.querySelector("#visual-toggle") as HTMLInputElement;

let currentPost: ExtractedPostContext | null = null;
let currentCandidates: CandidateResult[] = [];
let currentSettings: AppSettings | null = null;

function setStatus(kind: "idle" | "success" | "warning" | "error", text: string, copy?: string) {
  statusPill.className = `status-pill status-${kind}`;
  statusPill.textContent = text;
  statusCopy.textContent = copy || "";
}

function renderConfigBanner(settings: AppSettings) {
  const missingParts: string[] = [];

  if (!settings.backendUrl) {
    missingParts.push("Backend URL");
  }

  if (!settings.hasSecret) {
    missingParts.push("Bearer Secret");
  }

  if (missingParts.length === 0) {
    configBanner.hidden = true;
    configCopy.textContent = "";
    return;
  }

  configBanner.hidden = false;
  configCopy.textContent = `还没配置 ${missingParts.join(" / ")}，生成按钮会保持禁用。`;
}

function renderSummary(post: ExtractedPostContext | null, responseSummary?: string | null) {
  if (!post) {
    summaryMeta.textContent = "未识别到主帖";
    summaryText.textContent = "打开一条帖子详情页后，这里会显示主帖摘要。";
    return;
  }

  const displayName = post.authorName ? `${post.authorName} ${post.authorHandle}` : post.authorHandle;
  summaryMeta.textContent = displayName;
  summaryText.textContent = responseSummary || truncateText(post.text, 220);
}

function renderResults(response: GenerateCommentResponse | null) {
  resultsBlock.innerHTML = "";
  currentCandidates = [];

  if (!response) {
    return;
  }

  if (response.status === "refused") {
    const html = `
      <article class="refusal-card">
        <p class="result-headline">这条先别硬评</p>
        <p class="refusal-reason">${escapeHtml(
          response.refusalReason || "上下文太薄，强行评论会更像空话。"
        )}</p>
        ${
          response.qualityFlags.length
            ? `<p class="quality-flags">标记：${escapeHtml(response.qualityFlags.join(" · "))}</p>`
            : ""
        }
      </article>
    `;

    resultsBlock.innerHTML = html;
    return;
  }

  currentCandidates = response.candidates;

  resultsBlock.innerHTML = response.candidates
    .map(
      (candidate, index) => `
        <article class="candidate-card">
          <div class="candidate-head">
            <div>
              <p class="candidate-angle">${escapeHtml(candidate.angle)}</p>
              <p class="candidate-meta">${candidate.text.length} chars</p>
            </div>
            <button class="copy-button" type="button" data-copy-index="${index}">复制</button>
          </div>
          <p class="candidate-text">${escapeHtml(candidate.text)}</p>
        </article>
      `
    )
    .join("");

  if (response.qualityFlags.length) {
    const flags = document.createElement("p");
    flags.className = "quality-flags";
    flags.textContent = `标记：${response.qualityFlags.join(" · ")}`;
    resultsBlock.appendChild(flags);
  }
}

function updateGenerateButton() {
  const settingsReady = Boolean(currentSettings?.backendUrl && currentSettings?.hasSecret);
  generateButton.disabled = !currentPost || !settingsReady;
}

async function sendRuntimeMessage<T>(message: unknown): Promise<T> {
  return (await chrome.runtime.sendMessage(message)) as T;
}

async function refreshPostContext() {
  setStatus("idle", "读取中", "正在识别当前帖子…");
  renderResults(null);

  const response = await sendRuntimeMessage<ActivePostResponse>({
    type: MESSAGE_TYPES.GET_ACTIVE_POST_CONTEXT
  });

  if (!response.ok || !response.data) {
    currentPost = null;
    setStatus("warning", "未就绪", response.error || "当前页面无法使用。");
    renderSummary(null);
    updateGenerateButton();
    return;
  }

  currentPost = response.data;
  setStatus("success", "已识别", "可以生成候选评论。");
  renderSummary(response.data);
  updateGenerateButton();
}

async function runGeneration() {
  if (!currentPost) {
    return;
  }

  generateButton.disabled = true;
  generateButton.textContent = "正在生成…";
  setStatus("idle", "生成中", "正在向 Worker 请求候选评论…");

  const response = await sendRuntimeMessage<GenerateCommentRuntimeResponse>({
    type: MESSAGE_TYPES.GENERATE_COMMENT,
    post: currentPost
  });

  generateButton.textContent = "生成 3 条评论";
  updateGenerateButton();

  if (!response.ok || !response.data) {
    setStatus("error", "失败", response.error || "生成失败。");
    renderResults(null);
    return;
  }

  renderSummary(currentPost, response.data.postSummary);
  renderResults(response.data);

  if (response.data.status === "refused") {
    setStatus("warning", "建议跳过", response.data.refusalReason || "这条不值得硬评。");
    return;
  }

  setStatus("success", "已生成", "挑一条复制，再手动发到 X。");
}

async function copyCandidate(index: number, button: HTMLButtonElement) {
  const candidate = currentCandidates[index];
  if (!candidate) {
    return;
  }

  await navigator.clipboard.writeText(candidate.text);
  const originalText = button.textContent;
  button.textContent = "已复制";
  window.setTimeout(() => {
    button.textContent = originalText;
  }, 1200);
}

document.addEventListener("click", async (event) => {
  const target = event.target as HTMLElement | null;
  if (!target) {
    return;
  }

  if (target.id === "open-options") {
    chrome.runtime.openOptionsPage();
    return;
  }

  if (target.id === "generate-button") {
    await runGeneration();
    return;
  }

  const copyIndex = target.getAttribute("data-copy-index");
  if (copyIndex !== null && target instanceof HTMLButtonElement) {
    await copyCandidate(Number(copyIndex), target);
  }
});

visualToggle.addEventListener("change", async () => {
  if (!currentSettings) {
    return;
  }

  await saveSettings({
    backendUrl: currentSettings.backendUrl,
    rememberSecret: currentSettings.rememberSecret,
    alwaysQuestion: currentSettings.alwaysQuestion,
    tone: currentSettings.tone,
    secretInput: "",
    useVisualContext: visualToggle.checked
  });

  currentSettings = await loadSettings();
});

async function init() {
  currentSettings = await loadSettings();
  visualToggle.checked = currentSettings.useVisualContext;
  renderConfigBanner(currentSettings);
  updateGenerateButton();
  await refreshPostContext();
}

void init();
