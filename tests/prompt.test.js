import test from "node:test";
import assert from "node:assert/strict";

import {
  SYSTEM_PROMPT,
  buildTranslationSystemPrompt,
  buildUserMessage,
  normalizeModelOutput,
  withUserPreferences
} from "../src/lib/prompt.js";

test("system prompt asks for X-native English and preservation", () => {
  assert.match(SYSTEM_PROMPT, /X post or reply/);
  assert.match(SYSTEM_PROMPT, /@mentions/);
  assert.match(SYSTEM_PROMPT, /Output only/);
});

test("user message wraps source text in text tags", () => {
  assert.equal(buildUserMessage("你好"), "<text>\n你好\n</text>");
});

test("user message asks for a fresh alternative when previous translation exists", () => {
  const message = buildUserMessage("你好", "Hello");
  assert.match(message, /<text>\n你好\n<\/text>/);
  assert.match(message, /<previous_translation>\nHello\n<\/previous_translation>/);
  assert.match(message, /different natural English phrasing/i);
});

test("withUserPreferences returns the base prompt when preference is empty", () => {
  assert.equal(buildTranslationSystemPrompt("  "), SYSTEM_PROMPT);
  assert.equal(withUserPreferences("base", ""), "base");
});

test("withUserPreferences appends bounded user preferences", () => {
  const prompt = buildTranslationSystemPrompt("更口语一点，少用感叹号");
  assert.match(
    prompt,
    /<user_preferences>\n更口语一点，少用感叹号\n<\/user_preferences>/
  );

  const long = "a".repeat(600);
  const bounded = buildTranslationSystemPrompt(long);
  assert.ok(bounded.includes("a".repeat(500)));
  assert.ok(!bounded.includes("a".repeat(501)));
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
