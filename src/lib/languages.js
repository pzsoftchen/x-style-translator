export const NATIVE_LANGUAGES = [
  {
    code: "zh",
    label: "Chinese (Simplified)",
    promptName: "Simplified Chinese",
    displayLabel: "Chinese"
  },
  { code: "ja", label: "Japanese", promptName: "Japanese", displayLabel: "Japanese" },
  { code: "ko", label: "Korean", promptName: "Korean", displayLabel: "Korean" },
  { code: "es", label: "Spanish", promptName: "Spanish", displayLabel: "Spanish" },
  { code: "fr", label: "French", promptName: "French", displayLabel: "French" },
  { code: "de", label: "German", promptName: "German", displayLabel: "German" },
  {
    code: "pt",
    label: "Portuguese",
    promptName: "Portuguese",
    displayLabel: "Portuguese"
  },
  { code: "ru", label: "Russian", promptName: "Russian", displayLabel: "Russian" },
  { code: "ar", label: "Arabic", promptName: "Arabic", displayLabel: "Arabic" },
  { code: "hi", label: "Hindi", promptName: "Hindi", displayLabel: "Hindi" },
  { code: "en", label: "English", promptName: "English", displayLabel: "English" }
];

export const DEFAULT_NATIVE_LANGUAGE = "zh";

export function getNativeLanguage(code) {
  const key = String(code || "").trim().toLowerCase();
  const match = NATIVE_LANGUAGES.find(
    (language) =>
      language.code === key ||
      language.promptName.toLowerCase() === key ||
      language.label.toLowerCase() === key ||
      language.displayLabel.toLowerCase() === key
  );
  if (match) return match;
  return NATIVE_LANGUAGES.find(
    (language) => language.code === DEFAULT_NATIVE_LANGUAGE
  );
}

export function normalizeLanguageCode(code) {
  return String(code || "")
    .trim()
    .toLowerCase()
    .split(/[-_]/)[0];
}

export function detectedLanguageMatchesNative(detection, nativeLanguage) {
  const native = getNativeLanguage(nativeLanguage);
  const languages = Array.isArray(detection?.languages)
    ? detection.languages
    : [];
  if (!languages.length) return false;

  let top = null;
  for (const item of languages) {
    const percentage = Number(item?.percentage) || 0;
    if (!top || percentage > (Number(top.percentage) || 0)) {
      top = item;
    }
  }
  if (!top) return false;
  return normalizeLanguageCode(top.language) === native.code;
}
