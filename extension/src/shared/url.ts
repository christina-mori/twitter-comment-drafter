export function isSupportedTwitterUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.hostname === "x.com" || parsed.hostname === "twitter.com";
  } catch {
    return false;
  }
}

export function isPostDetailUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (!isSupportedTwitterUrl(url)) {
      return false;
    }

    return /\/status\/\d+/.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function getStatusId(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.pathname.match(/\/status\/(\d+)/)?.[1] ?? null;
  } catch {
    return null;
  }
}

export function cleanPostUrl(url: string): string {
  const parsed = new URL(url);
  parsed.search = "";
  parsed.hash = "";
  return parsed.toString();
}

export function normalizeBackendUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}
