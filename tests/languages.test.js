import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_NATIVE_LANGUAGE,
  NATIVE_LANGUAGES,
  getNativeLanguage
} from "../src/lib/languages.js";

test("default native language is Simplified Chinese", () => {
  assert.equal(DEFAULT_NATIVE_LANGUAGE, "zh");
  assert.equal(getNativeLanguage().code, "zh");
  assert.equal(getNativeLanguage("unknown").code, "zh");
});

test("native language lookup supports codes and prompt names", () => {
  assert.equal(getNativeLanguage("ja").displayLabel, "Japanese");
  assert.equal(getNativeLanguage("Japanese").displayLabel, "Japanese");
  assert.equal(getNativeLanguage("en").displayLabel, "English");
  assert.ok(NATIVE_LANGUAGES.some((language) => language.code === "en"));
});
