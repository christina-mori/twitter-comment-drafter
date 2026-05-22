import type {
  BackgroundResult,
  ExtractedPostContext,
  GenerateCommentRequest,
  GenerateCommentResponse
} from "./shared/contracts";
import type {
  ActivePostResponse,
  ContentScriptResponse,
  GenerateCommentMessage,
  GenerateCommentRuntimeResponse,
  GetActivePostContextMessage
} from "./shared/messages";
import { MESSAGE_TYPES } from "./shared/messages";
import { loadSettings } from "./shared/storage";
import { isPostDetailUrl, isSupportedTwitterUrl, normalizeBackendUrl } from "./shared/url";

async function getActiveTab(): Promise<{ id: number; url: string } | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab?.id || !tab?.url) {
    return null;
  }

  return { id: tab.id, url: tab.url };
}

async function ensureContentScript(tabId: number): Promise<void> {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"]
  });
}

async function readCurrentPostContext(): Promise<ActivePostResponse> {
  const tab = await getActiveTab();
  if (!tab) {
    return {
      ok: false,
      error: "没有找到当前标签页。"
    };
  }

  if (!isSupportedTwitterUrl(tab.url) || !isPostDetailUrl(tab.url)) {
    return {
      ok: false,
      error: "请先打开一条 X/Twitter 帖子详情页。"
    };
  }

  try {
    await ensureContentScript(tab.id);
    const response = (await chrome.tabs.sendMessage(tab.id, {
      type: MESSAGE_TYPES.EXTRACT_POST_CONTEXT
    })) as ContentScriptResponse;

    if (!response?.ok) {
      return {
        ok: false,
        error: response?.error || "没有读到当前帖子内容。"
      };
    }

    return { ok: true, data: response.data };
  } catch {
    return {
      ok: false,
      error: "没有连接到页面内容。请刷新帖子页面后重试。"
    };
  }
}

function toErrorResult(message: string): GenerateCommentRuntimeResponse {
  return {
    ok: false,
    error: message
  };
}

async function generateCommentDrafts(
  post: ExtractedPostContext
): Promise<GenerateCommentRuntimeResponse> {
  const settings = await loadSettings();

  if (!settings.backendUrl) {
    return toErrorResult("还没有填写 Backend URL。");
  }

  if (!settings.secret) {
    return toErrorResult("还没有填写 Bearer Secret。");
  }

  const requestBody: GenerateCommentRequest = {
    post,
    preferences: {
      alwaysQuestion: settings.alwaysQuestion,
      tone: settings.tone,
      useVisualContext: settings.useVisualContext
    }
  };

  const endpoint = `${normalizeBackendUrl(settings.backendUrl)}/generate-comment`;
  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${settings.secret}`
      },
      body: JSON.stringify(requestBody)
    });
  } catch {
    return toErrorResult("没有连上后端。请检查 Worker 地址和网络。");
  }

  let payload: GenerateCommentResponse | null = null;
  try {
    payload = (await response.json()) as GenerateCommentResponse;
  } catch {
    payload = null;
  }

  if (response.status === 401) {
    return toErrorResult("Bearer Secret 不正确，去设置页重新填写。");
  }

  if (!response.ok || !payload) {
    return toErrorResult(
      payload?.errorMessage || `后端请求失败（${response.status}）。`
    );
  }

  if (payload.status === "error") {
    return toErrorResult(payload.errorMessage || "后端返回了错误状态。");
  }

  return {
    ok: true,
    data: payload
  };
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get({
    alwaysQuestion: undefined,
    tone: undefined
  });

  if (typeof existing.alwaysQuestion === "undefined") {
    await chrome.storage.local.set({ alwaysQuestion: true });
  }

  if (typeof existing.tone === "undefined") {
    await chrome.storage.local.set({ tone: "safe" });
  }

  if (typeof (existing as { useVisualContext?: unknown }).useVisualContext === "undefined") {
    await chrome.storage.local.set({ useVisualContext: false });
  }
});

chrome.runtime.onMessage.addListener(
  (
    message:
      | GetActivePostContextMessage
      | GenerateCommentMessage,
    _sender: unknown,
    sendResponse: (response: BackgroundResult<unknown>) => void
  ) => {
    if (message?.type === MESSAGE_TYPES.GET_ACTIVE_POST_CONTEXT) {
      readCurrentPostContext().then(sendResponse);
      return true;
    }

    if (message?.type === MESSAGE_TYPES.GENERATE_COMMENT) {
      generateCommentDrafts(message.post).then(sendResponse);
      return true;
    }

    return false;
  }
);
