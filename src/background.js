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
  buildReplyOptionsFromSuggestions,
  buildReplySystemPrompt,
  buildReplyUserMessage,
  combineReplySuggestions,
  parseReplySuggestions
} from "./lib/replies.js";
import {
  DEFAULT_NATIVE_LANGUAGE,
  detectedLanguageMatchesNative,
  getNativeLanguage
} from "./lib/languages.js";

const REQUEST_TIMEOUT_MS = 45_000;
const MAX_INPUT_CHARS = 4_000;
const MAX_POST_CHARS = 4_000;
const MAX_THREAD_CHARS = 4_000;
const DEFAULT_SETTINGS = {
  provider: "openai",
  apiKey: "",
  model: "",
  nativeLanguage: DEFAULT_NATIVE_LANGUAGE,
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
      "Invalid API key or insufficient permissions. Check your settings."
    );
  }
  if (status === 429) {
    return new TranslateError(
      "rate_limited",
      "Too many requests or provider quota exceeded. Please try again later."
    );
  }
  if (status === 404) {
    return new TranslateError(
      "provider_error",
      `Incorrect model name or endpoint. Check your model settings (HTTP 404)${suffix}`
    );
  }
  if (status >= 500) {
    return new TranslateError(
      "provider_error",
      `Model provider is temporarily unavailable (HTTP ${status}). Please try again later.`
    );
  }
  return new TranslateError(
    "provider_error",
    `Model provider returned an error (HTTP ${status})${suffix}`
  );
}

async function getProviderConfig() {
  const settings = await chrome.storage.local.get(DEFAULT_SETTINGS);
  const provider = getProvider(settings.provider);
  if (!provider) {
    throw new TranslateError(
      "invalid_provider",
      "Invalid provider configuration. Select a provider in settings."
    );
  }

  const apiKey = (settings.apiKey || "").trim();
  if (!apiKey) {
    throw new TranslateError(
      "not_configured",
      "No API key is configured. Click \"Open settings\" to add one and try again."
    );
  }

  return {
    provider,
    apiKey,
    model: settings.model,
    nativeLanguage: settings.nativeLanguage || DEFAULT_NATIVE_LANGUAGE,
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
        "Request timed out. Check your network and try again."
      );
    }
    throw new TranslateError(
      "network_error",
      "Network request failed. Check your network, proxy, or provider URL."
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
      "The model provider returned an unreadable response."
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
    throw new TranslateError("empty_input", "There is no text to translate in the composer.");
  }
  if (Array.from(input).length > MAX_INPUT_CHARS) {
    throw new TranslateError(
      "too_long",
      `Content is too long. Maximum ${MAX_INPUT_CHARS} characters.`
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
    emptyMessage: "The model did not return a translation. Try again or choose another model."
  });

  const { warnings, charCount } = validateTranslation(input, parsed.text);
  if (parsed.finishReason === "length") {
    warnings.push("The translation may have been truncated. Try shortening the source text.");
  }

  return {
    text: parsed.text,
    warnings,
    charCount,
    provider: provider.id,
    model: usedModel
  };
}

async function isPostInNativeLanguage(text, nativeLanguage) {
  if (!text || typeof chrome === "undefined") return false;
  if (!chrome.i18n || typeof chrome.i18n.detectLanguage !== "function") {
    return false;
  }
  try {
    const detection = await chrome.i18n.detectLanguage(text);
    return detectedLanguageMatchesNative(detection, nativeLanguage);
  } catch {
    return false;
  }
}

function normalizeThreadContext(threadContext) {
  if (!Array.isArray(threadContext)) return [];
  const items = [];
  let remaining = MAX_THREAD_CHARS;
  for (const item of threadContext) {
    if (items.length >= 6 || remaining <= 0) break;
    const text =
      typeof item === "string"
        ? item.trim()
        : String(item?.text || "").trim();
    if (!text) continue;
    const author =
      item && typeof item === "object"
        ? String(item.author || "").trim().slice(0, 120)
        : "";
    const chars = Array.from(text);
    const limited =
      chars.length > remaining ? chars.slice(0, remaining).join("") : text;
    items.push(author ? { author, text: limited } : { text: limited });
    remaining -= Array.from(limited).length;
  }
  return items;
}

async function suggestRepliesFromSettings({
  originalPost,
  draft,
  originalAuthor,
  threadContext
}) {
  const post = typeof originalPost === "string" ? originalPost.trim() : "";
  if (!post) {
    throw new TranslateError("empty_post", "Could not read the original post.");
  }

  const draftText = typeof draft === "string" ? draft.trim() : "";
  if (Array.from(draftText).length > MAX_INPUT_CHARS) {
    throw new TranslateError(
      "too_long",
      `Content is too long. Maximum ${MAX_INPUT_CHARS} characters.`
    );
  }

  const postChars = Array.from(post);
  const limitedPost =
    postChars.length > MAX_POST_CHARS
      ? postChars.slice(0, MAX_POST_CHARS).join("")
      : post;
  const author =
    typeof originalAuthor === "string"
      ? originalAuthor.trim().slice(0, 200)
      : "";
  const limitedThread = normalizeThreadContext(threadContext);

  const { provider, apiKey, model, nativeLanguage, replyPreference } =
    await getProviderConfig();
  const target = getNativeLanguage(nativeLanguage);
  const nativeFirst =
    target.code !== "en"
      ? await isPostInNativeLanguage(limitedPost, target.code)
      : false;
  const userMessage = buildReplyUserMessage({
    originalPost: limitedPost,
    originalAuthor: author,
    threadContext: limitedThread,
    draft: draftText
  });
  const requestForLanguage = (language) =>
    requestChat({
      provider,
      apiKey,
      model,
      requestOptions: {
        systemPrompt: buildReplySystemPrompt(replyPreference, language),
        userMessage,
        temperature: 0.7,
        maxTokens: 900
      },
      emptyMessage:
        "The model did not return usable reply suggestions. Try again or choose another model."
    });

  let englishResult;
  let nativeResult = null;
  if (target.code === "en") {
    englishResult = await requestForLanguage("en");
  } else {
    [englishResult, nativeResult] = await Promise.all([
      requestForLanguage("en"),
      requestForLanguage(target.code)
    ]);
  }

  const usedModel = englishResult.model;
  const englishSuggestions = parseReplySuggestions(
    englishResult.parsed.text,
    "en"
  );
  let suggestions = englishSuggestions;
  if (nativeResult) {
    const nativeSuggestions = parseReplySuggestions(
      nativeResult.parsed.text,
      target.code
    );
    if (!englishSuggestions.length || !nativeSuggestions.length) {
      throw new TranslateError(
        "empty_response",
        "The model did not return usable reply suggestions. Try again or choose another model."
      );
    }
    suggestions = combineReplySuggestions(englishSuggestions, nativeSuggestions, {
      nativeFirst
    });
  }

  const options = buildReplyOptionsFromSuggestions(suggestions, draftText);
  if (!options.length) {
    throw new TranslateError(
      "empty_response",
      "The model did not return usable reply suggestions. Try again or choose another model."
    );
  }
  const truncationWarning =
    "Reply may have been truncated. Try again or choose another model.";
  if (englishResult.parsed.finishReason === "length") {
    for (const option of options) {
      if (option.language === "English") {
        option.warnings.push(truncationWarning);
      }
    }
  }
  if (nativeResult?.parsed.finishReason === "length") {
    for (const option of options) {
      if (option.language !== "English") {
        option.warnings.push(truncationWarning);
      }
    }
  }
  return {
    options,
    provider: provider.id,
    model: usedModel
  };
}

function toErrorResponse(error, fallbackMessage = "Translation failed. Please try again later.") {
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
      originalAuthor: message.originalAuthor,
      threadContext: message.threadContext,
      draft: message.draft
    }).then(
      (result) => sendResponse({ ok: true, ...result }),
      (error) =>
        sendResponse(toErrorResponse(error, "Failed to generate replies. Please try again later."))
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
