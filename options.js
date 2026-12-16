import { getProvider } from "./src/lib/providers.js";

const els = {
  provider: document.getElementById("provider"),
  apiKey: document.getElementById("apiKey"),
  toggleKey: document.getElementById("toggleKey"),
  keyLink: document.getElementById("keyLink"),
  model: document.getElementById("model"),
  modelHint: document.getElementById("modelHint"),
  translationPreference: document.getElementById("translationPreference"),
  replyPreference: document.getElementById("replyPreference"),
  save: document.getElementById("save"),
  test: document.getElementById("test"),
  status: document.getElementById("status"),
  testOutput: document.getElementById("testOutput")
};

const TEST_TEXT = "你好！今天天气不错，适合出去走走。";
const DEFAULTS = {
  provider: "openai",
  apiKey: "",
  model: "",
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
  els.keyLink.textContent = `获取 ${provider.label} API Key`;
  els.modelHint.textContent = `默认模型：${provider.defaultModel}。可以改成你账号可用的模型名。`;

  if (resetModel) {
    els.model.value = provider.defaultModel;
  }

  return provider;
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
  els.translationPreference.value = settings.translationPreference || "";
  els.replyPreference.value = settings.replyPreference || "";
  previousProvider = providerId;
  setStatus("");
}

async function saveSettings({ announce = true } = {}) {
  const providerId = els.provider.value;
  const provider = getProvider(providerId);
  if (!provider) {
    setStatus("服务商无效，请刷新页面。", "error");
    return null;
  }

  const apiKey = els.apiKey.value.trim();
  const model = els.model.value.trim() || provider.defaultModel;
  const translationPreference = els.translationPreference.value.trim();
  const replyPreference = els.replyPreference.value.trim();
  els.model.value = model;

  await chrome.storage.local.set({
    provider: providerId,
    apiKey,
    model,
    translationPreference,
    replyPreference
  });

  if (announce) {
    setStatus(
      apiKey ? "已保存。" : "已保存，但还没有填写 API Key。",
      apiKey ? "success" : "warning"
    );
  }

  return {
    providerId,
    apiKey,
    model,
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
    els.toggleKey.textContent = "显示";
    setStatus(
      "已切换服务商，请填写对应的 API Key（旧 Key 已清空，避免发错服务商）。",
      "warning"
    );
  }

  previousProvider = nextId;
  els.testOutput.hidden = true;
});

els.toggleKey.addEventListener("click", () => {
  const showing = els.apiKey.type === "text";
  els.apiKey.type = showing ? "password" : "text";
  els.toggleKey.textContent = showing ? "显示" : "隐藏";
});

els.save.addEventListener("click", async () => {
  els.save.disabled = true;
  try {
    await saveSettings();
    els.testOutput.hidden = true;
  } catch {
    setStatus("保存失败，请重试。", "error");
  } finally {
    els.save.disabled = false;
  }
});

els.test.addEventListener("click", async () => {
  if (els.test.disabled) return;

  els.test.disabled = true;
  els.save.disabled = true;
  els.testOutput.hidden = true;
  setStatus("正在测试连接…", "info");

  try {
    const saved = await saveSettings({ announce: false });
    if (!saved) return;

    if (!saved.apiKey) {
      setStatus("请先填写 API Key。", "error");
      return;
    }

    const response = await chrome.runtime.sendMessage({
      type: "TRANSLATE",
      text: TEST_TEXT
    });

    if (!response?.ok) {
      setStatus(
        response?.error?.message || "测试失败，请检查设置后重试。",
        "error"
      );
      return;
    }

    const provider = getProvider(saved.providerId);
    els.testOutput.textContent = response.text;
    els.testOutput.hidden = false;
    setStatus(
      `连接成功 · ${provider.label} / ${response.model}`,
      "success"
    );
  } catch {
    setStatus("测试请求失败，请刷新设置页后重试。", "error");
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

init().catch(() => {
  setStatus("读取设置失败，请刷新页面。", "error");
});
