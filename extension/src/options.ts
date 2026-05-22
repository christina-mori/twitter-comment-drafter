import { clearSecret, loadSettings, saveSettings } from "./shared/storage";
import type { TonePreference } from "./shared/contracts";

const form = document.querySelector("#settings-form") as HTMLFormElement;
const backendUrlInput = document.querySelector("#backend-url") as HTMLInputElement;
const bearerSecretInput = document.querySelector("#bearer-secret") as HTMLInputElement;
const rememberSecretInput = document.querySelector("#remember-secret") as HTMLInputElement;
const alwaysQuestionInput = document.querySelector("#always-question") as HTMLInputElement;
const toneSafeInput = document.querySelector("#tone-safe") as HTMLInputElement;
const toneSharpInput = document.querySelector("#tone-sharp") as HTMLInputElement;
const secretStatus = document.querySelector("#secret-status") as HTMLParagraphElement;
const saveStatus = document.querySelector("#save-status") as HTMLParagraphElement;
const clearSecretButton = document.querySelector("#clear-secret") as HTMLButtonElement;

function showSaveStatus(text: string) {
  saveStatus.textContent = text;
  window.setTimeout(() => {
    if (saveStatus.textContent === text) {
      saveStatus.textContent = "";
    }
  }, 1800);
}

async function refreshForm() {
  const settings = await loadSettings();

  backendUrlInput.value = settings.backendUrl;
  bearerSecretInput.value = "";
  rememberSecretInput.checked = settings.rememberSecret;
  alwaysQuestionInput.checked = settings.alwaysQuestion;
  toneSafeInput.checked = settings.tone === "safe";
  toneSharpInput.checked = settings.tone === "sharp";

  if (!settings.hasSecret) {
    secretStatus.textContent = "当前还没有保存 Bearer Secret。";
    return;
  }

  secretStatus.textContent =
    settings.storageLocation === "local"
      ? "当前门禁卡已长期保存。"
      : "当前门禁卡仅保存在本次浏览器会话。";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const tone: TonePreference = toneSharpInput.checked ? "sharp" : "safe";

  await saveSettings({
    backendUrl: backendUrlInput.value,
    rememberSecret: rememberSecretInput.checked,
    alwaysQuestion: alwaysQuestionInput.checked,
    tone,
    secretInput: bearerSecretInput.value
  });

  await refreshForm();
  showSaveStatus("设置已保存。");
});

clearSecretButton.addEventListener("click", async () => {
  await clearSecret();
  await refreshForm();
  showSaveStatus("已清除门禁卡。");
});

void refreshForm();
