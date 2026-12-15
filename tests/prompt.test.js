import test from "node:test";
import assert from "node:assert/strict";

import {
  SYSTEM_PROMPT,
  buildUserMessage,
  normalizeModelOutput
} from "../src/lib/prompt.js";

test("system prompt asks for X-native English and preservation", () => {
  assert.match(SYSTEM_PROMPT, /X post or reply/);
  assert.match(SYSTEM_PROMPT, /@mentions/);
  assert.match(SYSTEM_PROMPT, /Output only/);
});

test("user message wraps source text in text tags", () => {
  assert.equal(buildUserMessage("你好"), "<text>\n你好\n</text>");
});

test("normalizeModelOutput unwraps a fenced code block", () => {
  assert.equal(
    normalizeModelOutput("```text\nHello from X\n```"),
    "Hello from X"
  );
});

test("normalizeModelOutput strips a leading label", () => {
  assert.equal(normalizeModelOutput("Translation: Hello"), "Hello");
  assert.equal(normalizeModelOutput("译文：你好"), "你好");
});

test("normalizeModelOutput preserves internal line breaks", () => {
  assert.equal(
    normalizeModelOutput("First line\nSecond line"),
    "First line\nSecond line"
  );
});

test("normalizeModelOutput tolerates non-string input", () => {
  assert.equal(normalizeModelOutput(null), "");
  assert.equal(normalizeModelOutput(undefined), "");
});
