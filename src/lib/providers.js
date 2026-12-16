import {
  SYSTEM_PROMPT,
  buildUserMessage,
  normalizeModelOutput
} from "./prompt.js";

export const PROVIDERS = {
  openai: {
    id: "openai",
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    keyUrl: "https://platform.openai.com/api-keys"
  },
  deepseek: {
    id: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com",
    defaultModel: "deepseek-chat",
    keyUrl: "https://platform.deepseek.com/api_keys"
  },
  openrouter: {
    id: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    keyUrl: "https://openrouter.ai/keys"
  }
};

export function getProvider(id) {
  return Object.prototype.hasOwnProperty.call(PROVIDERS, id)
    ? PROVIDERS[id]
    : null;
}

export function buildChatRequest({
  providerId,
  apiKey,
  model,
  text,
  systemPrompt = SYSTEM_PROMPT,
  userMessage = buildUserMessage(text),
  temperature = 0.3,
  maxTokens = 800
}) {
  const provider = getProvider(providerId);
  if (!provider) throw new Error("Unknown provider");

  const selectedModel = (model || "").trim() || provider.defaultModel;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`
  };

  if (providerId === "openrouter") {
    headers["X-Title"] = "X Style Translator";
  }

  const body = {
    model: selectedModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userMessage }
    ],
    temperature,
    max_tokens: maxTokens,
    stream: false
  };

  return {
    url: `${provider.baseUrl}/chat/completions`,
    headers,
    body: JSON.stringify(body),
    model: selectedModel
  };
}

export function parseChatResponse(data) {
  const choice = data?.choices?.[0];
  const rawContent = choice?.message?.content;

  let content = "";
  if (typeof rawContent === "string") {
    content = rawContent;
  } else if (Array.isArray(rawContent)) {
    content = rawContent
      .map((part) => (typeof part === "string" ? part : part?.text || ""))
      .join("");
  }

  return {
    text: normalizeModelOutput(content),
    finishReason: choice?.finish_reason || null,
    usage: data?.usage || null
  };
}
