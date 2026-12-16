import test from "node:test";
import assert from "node:assert/strict";

import {
  PROVIDERS,
  buildChatRequest,
  getProvider,
  parseChatResponse
} from "../src/lib/providers.js";

test("provider registry exposes the three BYOK presets", () => {
  assert.deepEqual(Object.keys(PROVIDERS).sort(), [
    "deepseek",
    "openai",
    "openrouter"
  ]);
  assert.equal(getProvider("openai").defaultModel, "gpt-4o-mini");
  assert.equal(getProvider("unknown"), null);
});

test("buildChatRequest creates an OpenAI-compatible request", () => {
  const request = buildChatRequest({
    providerId: "openai",
    apiKey: "test-key",
    model: "",
    text: "你好"
  });

  assert.equal(request.url, "https://api.openai.com/v1/chat/completions");
  assert.equal(request.headers.Authorization, "Bearer test-key");
  assert.equal(request.headers["Content-Type"], "application/json");
  assert.equal(request.model, "gpt-4o-mini");

  const body = JSON.parse(request.body);
  assert.equal(body.model, "gpt-4o-mini");
  assert.equal(body.messages.length, 2);
  assert.equal(body.messages[0].role, "system");
  assert.equal(body.messages[1].content, "<text>\n你好\n</text>");
  assert.equal(body.stream, false);
});

test("provider-specific base URLs and defaults are used", () => {
  const deepseek = buildChatRequest({
    providerId: "deepseek",
    apiKey: "k",
    model: "deepseek-custom",
    text: "hi"
  });
  assert.equal(
    deepseek.url,
    "https://api.deepseek.com/chat/completions"
  );
  assert.equal(JSON.parse(deepseek.body).model, "deepseek-custom");

  const openrouter = buildChatRequest({
    providerId: "openrouter",
    apiKey: "k",
    model: "",
    text: "hi"
  });
  assert.equal(
    openrouter.url,
    "https://openrouter.ai/api/v1/chat/completions"
  );
  assert.equal(openrouter.headers["X-Title"], "X Style Translator");
  assert.equal(
    JSON.parse(openrouter.body).model,
    "openai/gpt-4o-mini"
  );
});

test("parseChatResponse reads message content and finish reason", () => {
  const parsed = parseChatResponse({
    choices: [
      { message: { content: "Hello" }, finish_reason: "stop" }
    ],
    usage: { total_tokens: 12 }
  });
  assert.equal(parsed.text, "Hello");
  assert.equal(parsed.finishReason, "stop");
  assert.equal(parsed.usage.total_tokens, 12);
});

test("parseChatResponse supports content arrays", () => {
  const parsed = parseChatResponse({
    choices: [
      {
        message: {
          content: [{ type: "text", text: "Hello " }, { type: "text", text: "X" }]
        },
        finish_reason: "stop"
      }
    ]
  });
  assert.equal(parsed.text, "Hello X");
});

test("parseChatResponse tolerates malformed data", () => {
  const parsed = parseChatResponse({});
  assert.equal(parsed.text, "");
  assert.equal(parsed.finishReason, null);
});

test("buildChatRequest accepts custom prompts and generation options", () => {
  const request = buildChatRequest({
    providerId: "openai",
    apiKey: "test-key",
    model: "gpt-4o-mini",
    systemPrompt: "custom system",
    userMessage: "custom user",
    temperature: 0.7,
    maxTokens: 1200
  });
  const body = JSON.parse(request.body);
  assert.equal(body.messages[0].content, "custom system");
  assert.equal(body.messages[1].content, "custom user");
  assert.equal(body.temperature, 0.7);
  assert.equal(body.max_tokens, 1200);
});
