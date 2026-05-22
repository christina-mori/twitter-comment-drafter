import type { AppSettings, TonePreference } from "./contracts";
import { normalizeBackendUrl } from "./url";

const DEFAULT_LOCAL_SETTINGS = {
  backendUrl: "",
  rememberSecret: false,
  alwaysQuestion: true,
  tone: "safe",
  useVisualContext: false,
  persistentSecret: ""
} as const;

const DEFAULT_SESSION_SETTINGS = {
  sessionSecret: ""
} as const;

interface SaveSettingsInput {
  backendUrl: string;
  rememberSecret: boolean;
  alwaysQuestion: boolean;
  tone: TonePreference;
  secretInput: string;
  useVisualContext?: boolean;
}

function normalizeTone(value: unknown): TonePreference {
  return value === "sharp" ? "sharp" : "safe";
}

export async function loadSettings(): Promise<AppSettings> {
  const local = await chrome.storage.local.get(DEFAULT_LOCAL_SETTINGS);
  const session = await chrome.storage.session.get(DEFAULT_SESSION_SETTINGS);

  const rememberSecret = Boolean(local.rememberSecret);
  const secret = rememberSecret
    ? String(local.persistentSecret ?? "")
    : String(session.sessionSecret ?? "");

  return {
    backendUrl: normalizeBackendUrl(String(local.backendUrl ?? "")),
    rememberSecret,
    alwaysQuestion: Boolean(local.alwaysQuestion),
    tone: normalizeTone(local.tone),
    useVisualContext: Boolean(local.useVisualContext),
    secret,
    hasSecret: secret.length > 0,
    storageLocation: secret.length
      ? rememberSecret
        ? "local"
        : "session"
      : "none"
  };
}

export async function saveSettings(input: SaveSettingsInput): Promise<void> {
  const existing = await loadSettings();
  const normalizedSecret = input.secretInput.trim() || existing.secret;
  const normalizedVisualPreference =
    typeof input.useVisualContext === "boolean"
      ? input.useVisualContext
      : existing.useVisualContext;

  await chrome.storage.local.set({
    backendUrl: normalizeBackendUrl(input.backendUrl),
    rememberSecret: input.rememberSecret,
    alwaysQuestion: input.alwaysQuestion,
    tone: input.tone,
    useVisualContext: normalizedVisualPreference,
    persistentSecret: input.rememberSecret ? normalizedSecret : ""
  });

  if (input.rememberSecret) {
    await chrome.storage.session.remove("sessionSecret");
    return;
  }

  await chrome.storage.local.remove("persistentSecret");

  if (normalizedSecret) {
    await chrome.storage.session.set({ sessionSecret: normalizedSecret });
    return;
  }

  await chrome.storage.session.remove("sessionSecret");
}

export async function clearSecret(): Promise<void> {
  await Promise.all([
    chrome.storage.local.remove("persistentSecret"),
    chrome.storage.session.remove("sessionSecret")
  ]);
}
