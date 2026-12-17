import { getProvider } from "./src/lib/providers.js";
import {
  DEFAULT_NATIVE_LANGUAGE,
  NATIVE_LANGUAGES,
  getNativeLanguage
} from "./src/lib/languages.js";

const els = {
  provider: document.getElementById("provider"),
  apiKey: document.getElementById("apiKey"),
  toggleKey: document.getElementById("toggleKey"),
  keyLink: document.getElementById("keyLink"),
  model: document.getElementById("model"),
  modelHint: document.getElementById("modelHint"),
  nativeLanguage: document.getElementById("nativeLanguage"),
  translationPreference: document.getElementById("translationPreference"),
  replyPreference: document.getElementById("replyPreference"),
  save: document.getElementById("save"),
  test: document.getElementById("test"),
  status: document.getElementById("status"),
  testOutput: document.getElementById("testOutput")
};

const TEST_TEXT = "Bonjour ! Il fait beau aujourd'hui, parfait pour une promenade.";
const DEFAULTS = {
  provider: "openai",
  apiKey: "",
  model: "",
  nativeLanguage: DEFAULT_NATIVE_LANGUAGE,
  translationPreference: "",
  replyPreference: ""
};
let previousProvider = "openai";

function setStatus(message, kind = "") {
  els.status.textContent = message;
  els.status.dataset.kind = kind;
}

function fillProviderUi(providerId, { resetModel = false } = {}) {
  const provider = getProvider(providerId);
  if (!provider) return null;

  els.keyLink.href = provider.keyUrl;
  els.keyLink.textContent = `Get ${provider.label} API Key`;
  els.modelHint.textContent = `Default model: ${provider.defaultModel}. You can change it to any model available to your account.`;

  if (resetModel) {
    els.model.value = provider.defaultModel;
  }

  return provider;
}

function fillNativeLanguageOptions() {
  for (const language of NATIVE_LANGUAGES) {
    const option = document.createElement("option");
    option.value = language.code;
    option.textContent = language.label;
    els.nativeLanguage.appendChild(option);
  }
}

async function init() {
  const settings = await chrome.storage.local.get(DEFAULTS);
  const providerId = getProvider(settings.provider)
    ? settings.provider
    : "openai";

  els.provider.value = providerId;
  els.apiKey.value = settings.apiKey || "";

  const provider = fillProviderUi(providerId);
  els.model.value = settings.model || provider.defaultModel;
  els.nativeLanguage.value = getNativeLanguage(
    settings.nativeLanguage
  ).code;
  els.translationPreference.value = settings.translationPreference || "";
  els.replyPreference.value = settings.replyPreference || "";
  previousProvider = providerId;
  setStatus("");
}

async function saveSettings({ announce = true } = {}) {
  const providerId = els.provider.value;
  const provider = getProvider(providerId);
  if (!provider) {
    setStatus("Invalid provider. Refresh the page.", "error");
    return null;
  }

  const apiKey = els.apiKey.value.trim();
  const model = els.model.value.trim() || provider.defaultModel;
  const nativeLanguage = getNativeLanguage(els.nativeLanguage.value).code;
  const translationPreference = els.translationPreference.value.trim();
  const replyPreference = els.replyPreference.value.trim();
  els.model.value = model;
  els.nativeLanguage.value = nativeLanguage;

  await chrome.storage.local.set({
    provider: providerId,
    apiKey,
    model,
    nativeLanguage,
    translationPreference,
    replyPreference
  });

  if (announce) {
    setStatus(
      apiKey ? "Saved." : "Saved, but no API key is set yet.",
      apiKey ? "success" : "warning"
    );
  }

  return {
    providerId,
    apiKey,
    model,
    nativeLanguage,
    translationPreference,
    replyPreference
  };
}

els.provider.addEventListener("change", () => {
  const nextId = els.provider.value;
  const nextProvider = fillProviderUi(nextId, { resetModel: true });
  if (!nextProvider) return;

  if (nextId !== previousProvider) {
    els.apiKey.value = "";
    els.apiKey.type = "password";
    els.toggleKey.textContent = "Show";
    setStatus(
      "Provider switched. Enter the API key for the new provider (the old key was cleared to avoid sending it to the wrong provider).",
      "warning"
    );
  }

  previousProvider = nextId;
  els.testOutput.hidden = true;
});

els.toggleKey.addEventListener("click", () => {
  const showing = els.apiKey.type === "text";
  els.apiKey.type = showing ? "password" : "text";
  els.toggleKey.textContent = showing ? "Show" : "Hide";
});

els.save.addEventListener("click", async () => {
  els.save.disabled = true;
  try {
    await saveSettings();
    els.testOutput.hidden = true;
  } catch {
    setStatus("Save failed. Please try again.", "error");
  } finally {
    els.save.disabled = false;
  }
});

els.test.addEventListener("click", async () => {
  if (els.test.disabled) return;

  els.test.disabled = true;
  els.save.disabled = true;
  els.testOutput.hidden = true;
  setStatus("Testing connection…", "info");

  try {
    const saved = await saveSettings({ announce: false });
    if (!saved) return;

    if (!saved.apiKey) {
      setStatus("Enter an API key first.", "error");
      return;
    }

    const response = await chrome.runtime.sendMessage({
      type: "TRANSLATE",
      text: TEST_TEXT
    });

    if (!response?.ok) {
      setStatus(
        response?.error?.message || "Test failed. Check your settings and try again.",
        "error"
      );
      return;
    }

    const provider = getProvider(saved.providerId);
    els.testOutput.textContent = response.text;
    els.testOutput.hidden = false;
    setStatus(
      `Connected · ${provider.label} / ${response.model}`,
      "success"
    );
  } catch {
    setStatus("Test request failed. Refresh the settings page and try again.", "error");
  } finally {
    els.test.disabled = false;
    els.save.disabled = false;
  }
});

for (const input of [els.apiKey, els.model]) {
  input.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    els.save.click();
  });
}

fillNativeLanguageOptions();
init().catch(() => {
  setStatus("Failed to load settings. Refresh the page.", "error");
});
