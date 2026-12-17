import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_NATIVE_LANGUAGE,
  NATIVE_LANGUAGES,
  detectedLanguageMatchesNative,
  getNativeLanguage,
  normalizeLanguageCode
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

test("normalizes detected language codes and matches configured native language", () => {
  assert.equal(normalizeLanguageCode("zh-CN"), "zh");
  assert.equal(normalizeLanguageCode("pt_BR"), "pt");
  assert.equal(normalizeLanguageCode("JA"), "ja");
  assert.equal(normalizeLanguageCode(""), "");

  assert.equal(
    detectedLanguageMatchesNative(
      { languages: [{ language: "zh-CN", percentage: 94 }] },
      "zh"
    ),
    true
  );
  assert.equal(
    detectedLanguageMatchesNative(
      { languages: [{ language: "ja", percentage: 88 }] },
      "ja"
    ),
    true
  );
  assert.equal(
    detectedLanguageMatchesNative(
      { languages: [{ language: "en", percentage: 96 }] },
      "zh"
    ),
    false
  );
  assert.equal(
    detectedLanguageMatchesNative(
      { languages: [{ language: "zh", percentage: 30 }, { language: "es", percentage: 62 }] },
      "zh"
    ),
    false
  );
  assert.equal(detectedLanguageMatchesNative(null, "zh"), false);
});
