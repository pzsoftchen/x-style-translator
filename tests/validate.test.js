import test from "node:test";
import assert from "node:assert/strict";

import {
  X_CHAR_LIMIT,
  validateTranslation
} from "../src/lib/validate.js";

test("no warnings when mentions, links, numbers and emoji are preserved", () => {
  const original =
    "你看 https://example.com/a?b=1 @alice #AI 的 100 块方案 🚀";
  const translated =
    "Check https://example.com/a?b=1 @alice #AI — the 100-dollar plan 🚀";
  const result = validateTranslation(original, translated);

  assert.deepEqual(result.warnings, []);
  assert.equal(result.charCount, Array.from(translated).length);
});

test("warnings identify missing mentions, hashtags, URLs and numbers", () => {
  const original =
    "你看 https://example.com/a @alice #AI 的 100 块方案";
  const translated = "Check out the plan";
  const result = validateTranslation(original, translated);

  assert.equal(result.warnings.length, 4);
  assert.ok(result.warnings.some((warning) => warning.includes("@alice")));
  assert.ok(result.warnings.some((warning) => warning.includes("#AI")));
  assert.ok(
    result.warnings.some((warning) =>
      warning.includes("https://example.com/a")
    )
  );
  assert.ok(result.warnings.some((warning) => warning.includes("100")));
});

test("emoji count changes produce a warning", () => {
  const result = validateTranslation("出发 🚀🚀", "Let's go 🚀");
  assert.ok(
    result.warnings.some((warning) => warning.includes("Emoji count"))
  );
});

test("emoji count check can be disabled for generated replies", () => {
  const result = validateTranslation("赞同", "Sounds good 😄", {
    checkEmojiCount: false
  });
  assert.ok(
    !result.warnings.some((warning) => warning.includes("Emoji count"))
  );
});

test("translations over the standard X limit produce a warning", () => {
  const translated = "a".repeat(X_CHAR_LIMIT + 1);
  const result = validateTranslation("长文本", translated);
  assert.equal(result.charCount, X_CHAR_LIMIT + 1);
  assert.ok(
    result.warnings.some((warning) => warning.includes(String(X_CHAR_LIMIT)))
  );
});

test("mentions and hashtags are compared case-insensitively", () => {
  const result = validateTranslation("@Alice #AI", "@alice #ai");
  assert.deepEqual(result.warnings, []);
});

test("URL regex does not include trailing sentence punctuation", () => {
  const original = "见 https://example.com/a.";
  const translated = "See https://example.com/a.";
  const result = validateTranslation(original, translated);
  assert.deepEqual(result.warnings, []);
});
