import test from "node:test";
import assert from "node:assert/strict";

import {
  REPLY_SYSTEM_PROMPT,
  buildReplyOptions,
  buildReplySystemPrompt,
  buildReplyUserMessage,
  parseReplySuggestions
} from "../src/lib/replies.js";

test("buildReplyUserMessage includes the original post and optional draft", () => {
  const withDraft = buildReplyUserMessage({
    originalPost: "Original post text",
    draft: "写个赞同的回复"
  });
  assert.match(withDraft, /<original_post>\nOriginal post text\n<\/original_post>/);
  assert.match(withDraft, /<draft>\n写个赞同的回复\n<\/draft>/);

  const withoutDraft = buildReplyUserMessage({
    originalPost: "Original post text",
    draft: ""
  });
  assert.match(withoutDraft, /<original_post>/);
  assert.doesNotMatch(withoutDraft, /<draft>/);
});

test("buildReplySystemPrompt keeps defaults or appends user preferences", () => {
  assert.equal(buildReplySystemPrompt(""), REPLY_SYSTEM_PROMPT);
  const prompt = buildReplySystemPrompt("语气友好一点");
  assert.match(prompt, /<user_preferences>\n语气友好一点\n<\/user_preferences>/);
});

test("parseReplySuggestions parses a JSON array and keeps at most three", () => {
  const raw = JSON.stringify(["Reply one", "Reply two", "Reply three", "Extra"]);
  assert.deepEqual(parseReplySuggestions(raw), [
    { style: "自然", text: "Reply one" },
    { style: "简洁", text: "Reply two" },
    { style: "有互动感", text: "Reply three" }
  ]);
});

test("parseReplySuggestions strips a code fence and maps style objects", () => {
  const raw =
    "```json\n" +
    JSON.stringify([
      { style: "natural", text: "First" },
      { style: "concise", text: "Second" },
      { style: "playful", text: "Third" }
    ]) +
    "\n```";
  assert.deepEqual(parseReplySuggestions(raw), [
    { style: "自然", text: "First" },
    { style: "简洁", text: "Second" },
    { style: "有互动感", text: "Third" }
  ]);
});

test("parseReplySuggestions falls back to a numbered list", () => {
  const raw = "1. First reply\n2. Second reply\n3. Third reply";
  assert.deepEqual(parseReplySuggestions(raw), [
    { style: "自然", text: "First reply" },
    { style: "简洁", text: "Second reply" },
    { style: "有互动感", text: "Third reply" }
  ]);
});

test("parseReplySuggestions tolerates malformed input", () => {
  assert.deepEqual(parseReplySuggestions(null), []);
  assert.deepEqual(parseReplySuggestions("[]"), []);
});

test("buildReplyOptions validates draft tokens and counts characters", () => {
  const raw = JSON.stringify([
    "Thanks @alice for the 100 tips",
    "Great thread!",
    "Love this"
  ]);
  const options = buildReplyOptions(raw, "谢谢 @alice 的 100 个建议");
  assert.equal(options.length, 3);
  assert.equal(options[0].style, "自然");
  assert.equal(options[0].charCount, Array.from(options[0].text).length);
  assert.deepEqual(options[0].warnings, []);
  assert.ok(
    options[1].warnings.some((warning) => warning.includes("@alice"))
  );
  assert.ok(
    options[1].warnings.some((warning) => warning.includes("100"))
  );
});

test("buildReplyOptions does not warn about emoji count changes in replies", () => {
  const raw = JSON.stringify(["Sounds good 😄", "Great!", "Nice"]);
  const options = buildReplyOptions(raw, "赞同");
  assert.deepEqual(options[0].warnings, []);
});

test("buildReplyOptions warns when a draftless reply exceeds the X limit", () => {
  const raw = JSON.stringify(["a".repeat(281), "Short reply", "Another reply"]);
  const options = buildReplyOptions(raw, "");
  assert.equal(options.length, 3);
  assert.ok(
    options[0].warnings.some((warning) => warning.includes("280"))
  );
  assert.deepEqual(options[1].warnings, []);
});
