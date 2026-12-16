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

test("reply prompt requires direct bilingual replies to the original post", () => {
  assert.match(REPLY_SYSTEM_PROMPT, /directly respond/i);
  assert.match(REPLY_SYSTEM_PROMPT, /do not (?:copy|rewrite|repeat|paraphrase)/i);
  assert.match(REPLY_SYSTEM_PROMPT, /English/i);
  assert.match(REPLY_SYSTEM_PROMPT, /Simplified Chinese/i);
  assert.match(REPLY_SYSTEM_PROMPT, /6 reply options/i);
  assert.doesNotMatch(REPLY_SYSTEM_PROMPT, /same language as the original post/i);
  assert.match(REPLY_SYSTEM_PROMPT, /original author/i);
  assert.match(REPLY_SYSTEM_PROMPT, /language name/i);
});

test("parseReplySuggestions parses a JSON array and keeps at most six", () => {
  const raw = JSON.stringify([
    { style: "natural", lang: "en", text: "Natural EN" },
    { style: "natural", lang: "zh", text: "自然中文" },
    { style: "concise", lang: "en", text: "Concise EN" },
    { style: "concise", lang: "zh", text: "简洁中文" },
    { style: "playful", lang: "en", text: "Playful EN" },
    { style: "playful", lang: "zh", text: "互动中文" },
    { style: "natural", lang: "en", text: "Extra" }
  ]);
  assert.deepEqual(parseReplySuggestions(raw), [
    { style: "自然", language: "英文", text: "Natural EN" },
    { style: "自然", language: "中文", text: "自然中文" },
    { style: "简洁", language: "英文", text: "Concise EN" },
    { style: "简洁", language: "中文", text: "简洁中文" },
    { style: "有互动感", language: "英文", text: "Playful EN" },
    { style: "有互动感", language: "中文", text: "互动中文" }
  ]);
});

test("parseReplySuggestions strips a code fence and maps style objects", () => {
  const raw =
    "```json\n" +
    JSON.stringify([
      { style: "natural", lang: "en", text: "First" },
      { style: "concise", lang: "zh", text: "第二" }
    ]) +
    "\n```";
  assert.deepEqual(parseReplySuggestions(raw), [
    { style: "自然", language: "英文", text: "First" },
    { style: "简洁", language: "中文", text: "第二" }
  ]);
});

test("parseReplySuggestions falls back to a numbered list", () => {
  const raw =
    "1. First EN\n2. 第一条中文\n3. Second EN\n4. 第二条中文\n5. Third EN\n6. 第三条中文";
  assert.deepEqual(parseReplySuggestions(raw), [
    { style: "自然", language: "英文", text: "First EN" },
    { style: "自然", language: "中文", text: "第一条中文" },
    { style: "简洁", language: "英文", text: "Second EN" },
    { style: "简洁", language: "中文", text: "第二条中文" },
    { style: "有互动感", language: "英文", text: "Third EN" },
    { style: "有互动感", language: "中文", text: "第三条中文" }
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
  assert.equal(options[0].language, "英文");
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
