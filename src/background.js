import {
  buildChatRequest,
  getProvider,
  parseChatResponse
} from "./lib/providers.js";
import { validateTranslation } from "./lib/validate.js";
import {
  buildTranslationSystemPrompt,
  buildUserMessage
} from "./lib/prompt.js";
import {
  buildReplyOptions,
  buildReplySystemPrompt,
  buildReplyUserMessage
} from "./lib/replies.js";

const REQUEST_TIMEOUT_MS = 45_000;
const MAX_INPUT_CHARS = 4_000;
const MAX_POST_CHARS = 4_000;
const DEFAULT_SETTINGS = {
  provider: "openai",
  apiKey: "",
  model: "",
  translationPreference: "",
  replyPreference: ""
};

class TranslateError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "TranslateError";
    this.code = code;
  }
}

function safeDetail(detail) {
  return String(detail || "")
    .replace(/\s+/g, " ")
    .slice(0, 200);
}

function httpError(status, detail) {
  const suffix = detail ? `：${safeDetail(detail)}` : "";

  if (status === 401 || status === 403) {
    return new TranslateError(
      "invalid_key",
      "API Key 无效或没有权限，请检查设置。"
    );
  }
  if (status === 429) {
    return new TranslateError(
      "rate_limited",
      "请求过于频繁或服务商额度不足，请稍后再试。"
    );
  }
  if (status === 404) {
    return new TranslateError(
      "provider_error",
      `模型名称或接口地址不正确，请检查模型设置（HTTP 404）${suffix}`
    );
  }
  if (status >= 500) {
    return new TranslateError(
      "provider_error",
      `模型服务暂时不可用（HTTP ${status}），请稍后再试。`
    );
  }
  return new TranslateError(
    "provider_error",
    `模型服务返回错误（HTTP ${status}）${suffix}`
  );
}

async function getProviderConfig() {
  const settings = await chrome.storage.local.get(DEFAULT_SETTINGS);
  const provider = getProvider(settings.provider);
  if (!provider) {
    throw new TranslateError(
      "invalid_provider",
      "服务商配置无效，请在设置里重新选择。"
    );
  }

  const apiKey = (settings.apiKey || "").trim();
  if (!apiKey) {
    throw new TranslateError(
      "not_configured",
      "还没有配置 API Key。点击“打开设置”填写后重试。"
    );
  }

  return {
    provider,
    apiKey,
    model: settings.model,
    translationPreference: settings.translationPreference || "",
    replyPreference: settings.replyPreference || ""
  };
}

async function requestChat({
  provider,
  apiKey,
  model,
  requestOptions,
  emptyMessage
}) {
  const request = buildChatRequest({
    providerId: provider.id,
    apiKey,
    model,
    ...requestOptions
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(request.url, {
      method: "POST",
      headers: request.headers,
      body: request.body,
      signal: controller.signal
    });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new TranslateError(
        "timeout",
        "请求超时，请检查网络后重试。"
      );
    }
    throw new TranslateError(
      "network_error",
      "网络请求失败，请检查网络、代理或服务商地址。"
    );
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    let detail = "";
    try {
      const errorBody = await response.json();
      detail = errorBody?.error?.message || errorBody?.message || "";
    } catch {
      // The response may not be JSON.
    }
    throw httpError(response.status, detail);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new TranslateError(
      "bad_response",
      "模型服务返回了无法解析的内容。"
    );
  }

  const parsed = parseChatResponse(data);
  if (!parsed.text) {
    throw new TranslateError("empty_response", emptyMessage);
  }

  return { parsed, provider, model: request.model };
}

async function translateFromSettings(rawText, previousTranslation = "") {
  const input = typeof rawText === "string" ? rawText.trim() : "";
  if (!input) {
    throw new TranslateError("empty_input", "输入框里还没有可翻译的文字。");
  }
  if (Array.from(input).length > MAX_INPUT_CHARS) {
    throw new TranslateError(
      "too_long",
      `内容过长，最多支持 ${MAX_INPUT_CHARS} 字符。`
    );
  }

  const { provider, apiKey, model, translationPreference } =
    await getProviderConfig();
  const { parsed, model: usedModel } = await requestChat({
    provider,
    apiKey,
    model,
    requestOptions: {
      text: input,
      systemPrompt: buildTranslationSystemPrompt(translationPreference),
      userMessage: buildUserMessage(input, previousTranslation)
    },
    emptyMessage: "模型没有返回译文，请重试或换一个模型。"
  });

  const { warnings, charCount } = validateTranslation(input, parsed.text);
  if (parsed.finishReason === "length") {
    warnings.push("译文可能被截断，建议缩短原文后重试。");
  }

  return {
    text: parsed.text,
    warnings,
    charCount,
    provider: provider.id,
    model: usedModel
  };
}

async function suggestRepliesFromSettings({ originalPost, draft }) {
  const post = typeof originalPost === "string" ? originalPost.trim() : "";
  if (!post) {
    throw new TranslateError("empty_post", "没有读取到原帖内容。");
  }

  const draftText = typeof draft === "string" ? draft.trim() : "";
  if (Array.from(draftText).length > MAX_INPUT_CHARS) {
    throw new TranslateError(
      "too_long",
      `内容过长，最多支持 ${MAX_INPUT_CHARS} 字符。`
    );
  }

  const postChars = Array.from(post);
  const limitedPost =
    postChars.length > MAX_POST_CHARS
      ? postChars.slice(0, MAX_POST_CHARS).join("")
      : post;

  const { provider, apiKey, model, replyPreference } =
    await getProviderConfig();
  const { parsed, model: usedModel } = await requestChat({
    provider,
    apiKey,
    model,
    requestOptions: {
      systemPrompt: buildReplySystemPrompt(replyPreference),
      userMessage: buildReplyUserMessage({
        originalPost: limitedPost,
        draft: draftText
      }),
      temperature: 0.7,
      maxTokens: 1_600
    },
    emptyMessage: "模型没有返回可用的回复建议，请重试或换一个模型。"
  });

  const options = buildReplyOptions(parsed.text, draftText);
  if (!options.length) {
    throw new TranslateError(
      "empty_response",
      "模型没有返回可用的回复建议，请重试或换一个模型。"
    );
  }
  if (parsed.finishReason === "length") {
    for (const option of options) {
      option.warnings.push("回复可能被截断，建议重试或换一个模型。");
    }
  }

  return {
    options,
    provider: provider.id,
    model: usedModel
  };
}

function toErrorResponse(error, fallbackMessage = "翻译失败，请稍后重试。") {
  if (error instanceof TranslateError) {
    return { ok: false, error: { code: error.code, message: error.message } };
  }
  console.error("X Style Translator: unexpected error");
  return {
    ok: false,
    error: { code: "unexpected", message: fallbackMessage }
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return undefined;

  if (message.type === "TRANSLATE") {
    translateFromSettings(message.text, message.previousTranslation).then(
      (result) => sendResponse({ ok: true, ...result }),
      (error) => sendResponse(toErrorResponse(error))
    );
    return true;
  }

  if (message.type === "SUGGEST_REPLIES") {
    suggestRepliesFromSettings({
      originalPost: message.originalPost,
      draft: message.draft
    }).then(
      (result) => sendResponse({ ok: true, ...result }),
      (error) =>
        sendResponse(toErrorResponse(error, "生成回复失败，请稍后重试。"))
    );
    return true;
  }

  if (message.type === "OPEN_OPTIONS") {
    chrome.runtime.openOptionsPage();
    sendResponse({ ok: true });
    return false;
  }

  return undefined;
});

chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    chrome.runtime.openOptionsPage();
  }
});
