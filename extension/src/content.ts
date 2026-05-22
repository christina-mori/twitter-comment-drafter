import type { ExtractedPostContext } from "./shared/contracts";
import type {
  ContentScriptResponse,
  ExtractPostContextMessage
} from "./shared/messages";
import { MESSAGE_TYPES } from "./shared/messages";
import { cleanPostUrl, getStatusId, isPostDetailUrl } from "./shared/url";
import { normalizeWhitespace } from "./shared/strings";

function textFromElement(element: Element | null): string {
  if (!element) {
    return "";
  }

  return normalizeWhitespace(
    (element as HTMLElement).innerText || element.textContent || ""
  );
}

function findPrimaryArticle(doc: Document, url: string): HTMLElement | null {
  const statusId = getStatusId(url);
  if (!statusId) {
    return null;
  }

  const articles = Array.from(doc.querySelectorAll("article")) as HTMLElement[];
  let bestArticle: HTMLElement | null = null;
  let bestScore = -1;

  for (const article of articles) {
    let score = 0;

    if (article.querySelector(`a[href*="/status/${statusId}"]`)) {
      score += 100;
    }

    if (article.querySelector("div[data-testid='tweetText']")) {
      score += 25;
    }

    if (article.querySelector("time")) {
      score += 10;
    }

    score -= article.querySelectorAll("article").length * 20;

    if (score > bestScore) {
      bestScore = score;
      bestArticle = article;
    }
  }

  return bestScore >= 25 ? bestArticle : null;
}

function collectTweetTexts(article: HTMLElement): string[] {
  const nodes = Array.from(
    article.querySelectorAll("div[data-testid='tweetText'], div[data-testid='card.wrapper'] [dir='ltr']")
  ) as HTMLElement[];

  const texts = nodes
    .filter((node) => {
      const closestArticle = node.closest("article");
      return closestArticle === article || closestArticle === null;
    })
    .map((node) => normalizeWhitespace(node.innerText || node.textContent || ""))
    .filter(Boolean);

  return Array.from(new Set(texts));
}

function extractAuthor(article: HTMLElement, url: string): { authorHandle: string; authorName: string | null } {
  const pathnameMatch = new URL(url).pathname.match(/^\/([^/]+)\/status\/\d+/);
  let authorHandle = pathnameMatch ? `@${pathnameMatch[1]}` : "@unknown";
  let authorName: string | null = null;

  const userNameBlock = article.querySelector("div[data-testid='User-Name']");
  if (userNameBlock) {
    const pieces = Array.from(userNameBlock.querySelectorAll("span"))
      .map((node) => normalizeWhitespace(node.textContent))
      .filter(Boolean);

    const handlePiece = pieces.find((piece) => piece.startsWith("@"));
    const namePiece = pieces.find(
      (piece) =>
        !piece.startsWith("@") &&
        piece !== "·" &&
        !/^\d/.test(piece) &&
        !/^([AP]M|[ap]m)$/.test(piece)
    );

    if (handlePiece) {
      authorHandle = handlePiece;
    }

    if (namePiece) {
      authorName = namePiece;
    }
  }

  return { authorHandle, authorName };
}

function extractMediaSummary(article: HTMLElement): string | null {
  const parts: string[] = [];

  if (article.querySelector("[data-testid='tweetPhoto']")) {
    parts.push("Contains image media.");
  }

  if (article.querySelector("[data-testid='videoComponent']")) {
    parts.push("Contains video media.");
  }

  if (article.querySelector("[data-testid='card.wrapper']")) {
    parts.push("Contains a link preview or card.");
  }

  const imageAltTexts = Array.from(
    article.querySelectorAll("[data-testid='tweetPhoto'] img[alt]")
  )
    .map((node) => normalizeWhitespace(node.getAttribute("alt")))
    .filter((value) => value && value.toLowerCase() !== "image");

  if (imageAltTexts.length > 0) {
    parts.push(`Image alt text: ${Array.from(new Set(imageAltTexts)).join("; ")}`);
  }

  return parts.length > 0 ? parts.join(" ") : null;
}

function extractVisualContext(article: HTMLElement): string | null {
  const details: string[] = [];

  const imageAltTexts = Array.from(
    article.querySelectorAll("[data-testid='tweetPhoto'] img[alt]")
  )
    .map((node) => normalizeWhitespace(node.getAttribute("alt")))
    .filter((value) => value && value.toLowerCase() !== "image");

  if (imageAltTexts.length > 0) {
    details.push(`Image details: ${Array.from(new Set(imageAltTexts)).join("; ")}`);
  }

  const videoLabels = Array.from(
    article.querySelectorAll("[data-testid='videoComponent'] [aria-label]")
  )
    .map((node) => normalizeWhitespace(node.getAttribute("aria-label")))
    .filter(Boolean);

  if (videoLabels.length > 0) {
    details.push(`Video frame details: ${Array.from(new Set(videoLabels)).join("; ")}`);
  }

  const linkPreviewTexts = Array.from(
    article.querySelectorAll("[data-testid='card.wrapper'] span")
  )
    .map((node) => normalizeWhitespace(node.textContent))
    .filter(Boolean)
    .slice(0, 6);

  if (linkPreviewTexts.length > 0) {
    details.push(`Preview text: ${Array.from(new Set(linkPreviewTexts)).join(" | ")}`);
  }

  return details.length > 0 ? details.join(" ") : null;
}

function extractVisualUrls(article: HTMLElement): string[] {
  const urls = new Set<string>();

  const imageNodes = Array.from(
    article.querySelectorAll("[data-testid='tweetPhoto'] img")
  ) as HTMLImageElement[];

  for (const node of imageNodes) {
    const url = normalizeWhitespace(node.currentSrc || node.src);
    if (url.startsWith("http")) {
      urls.add(url);
    }
  }

  const videoPosterNodes = Array.from(
    article.querySelectorAll("[data-testid='videoComponent'] video[poster], [data-testid='videoComponent'] img")
  ) as Array<HTMLVideoElement | HTMLImageElement>;

  for (const node of videoPosterNodes) {
    const rawUrl =
      node instanceof HTMLVideoElement
        ? normalizeWhitespace(node.poster)
        : normalizeWhitespace(node.currentSrc || node.src);
    if (rawUrl.startsWith("http")) {
      urls.add(rawUrl);
    }
  }

  return Array.from(urls).slice(0, 3);
}

function extractReplyContext(article: HTMLElement): string | null {
  const candidates = Array.from(article.querySelectorAll("span, div"));
  for (const node of candidates) {
    const text = textFromElement(node);
    if (/^replying to/i.test(text)) {
      return text;
    }
  }

  return null;
}

function extractPostContext(doc: Document, url: string): ContentScriptResponse {
  if (!isPostDetailUrl(url)) {
    return {
      ok: false,
      error: "当前页面不是帖子详情页。"
    };
  }

  const article = findPrimaryArticle(doc, url);
  if (!article) {
    return {
      ok: false,
      error: "没有定位到主帖内容，请刷新页面后再试。"
    };
  }

  const texts = collectTweetTexts(article);
  const text = texts[0] ?? "";
  if (!text) {
    return {
      ok: false,
      error: "找到帖子容器，但没有读到正文。"
    };
  }

  const { authorHandle, authorName } = extractAuthor(article, url);

  const context: ExtractedPostContext = {
    url: cleanPostUrl(url),
    authorHandle,
    authorName,
    text,
    quotedText: texts[1] ?? null,
    mediaSummary: extractMediaSummary(article),
    replyContext: extractReplyContext(article),
    visualContext: extractVisualContext(article),
    visualUrls: extractVisualUrls(article)
  };

  return { ok: true, data: context };
}

if (!window.__twitterCommentDrafterContentInjected) {
  window.__twitterCommentDrafterContentInjected = true;

  chrome.runtime.onMessage.addListener(
    (message: ExtractPostContextMessage, _sender: unknown, sendResponse: (response: ContentScriptResponse) => void) => {
      if (message?.type !== MESSAGE_TYPES.EXTRACT_POST_CONTEXT) {
        return false;
      }

      sendResponse(extractPostContext(document, window.location.href));
      return false;
    }
  );
}
