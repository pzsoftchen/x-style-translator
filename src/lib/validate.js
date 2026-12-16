const URL_RE = /https?:\/\/[^\s<>"'`]+/gi;
const MENTION_RE = /(?<![A-Za-z0-9_])@[A-Za-z0-9_]+/g;
const HASHTAG_RE = /(?<![\p{L}\p{N}_])#[\p{L}\p{N}_]+/gu;
const NUMBER_RE = /(?<![\p{L}\p{N}_])\d+(?:[.,]\d+)?%?/gu;
const EMOJI_RE = /\p{Extended_Pictographic}/gu;

export const X_CHAR_LIMIT = 280;

function unique(items) {
  return [...new Set(items)];
}

function extractTokens(text) {
  const urls = unique(
    (text.match(URL_RE) || []).map((url) => url.replace(/[),.;!?]+$/, ""))
  );
  const mentions = unique(text.match(MENTION_RE) || []);
  const hashtags = unique(text.match(HASHTAG_RE) || []);
  const numbers = unique(text.match(NUMBER_RE) || []);
  return { urls, mentions, hashtags, numbers };
}

function missingTokens(tokens, translated, caseInsensitive = false) {
  const haystack = caseInsensitive ? translated.toLowerCase() : translated;
  return tokens.filter((token) => {
    const needle = caseInsensitive ? token.toLowerCase() : token;
    return !haystack.includes(needle);
  });
}

function formatMissing(label, missing) {
  const shown = missing.slice(0, 5).join(", ");
  const more = missing.length > 5 ? ` 等 ${missing.length} 项` : "";
  return `译文可能丢失或改写了${label}：${shown}${more}`;
}

export function validateTranslation(original, translated, options = {}) {
  const { checkEmojiCount = true } = options;
  const warnings = [];
  const originalTokens = extractTokens(original);
  const translatedTokens = extractTokens(translated);

  const missingMentions = missingTokens(
    originalTokens.mentions,
    translated,
    true
  );
  if (missingMentions.length) {
    warnings.push(formatMissing(" @ 用户名", missingMentions));
  }

  const missingHashtags = missingTokens(
    originalTokens.hashtags,
    translated,
    true
  );
  if (missingHashtags.length) {
    warnings.push(formatMissing(" # 标签", missingHashtags));
  }

  const missingUrls = missingTokens(originalTokens.urls, translated);
  if (missingUrls.length) {
    warnings.push(formatMissing("链接", missingUrls));
  }

  const missingNumbers = missingTokens(originalTokens.numbers, translated);
  if (missingNumbers.length) {
    warnings.push(formatMissing("数字", missingNumbers));
  }

  const originalEmojiCount = (original.match(EMOJI_RE) || []).length;
  const translatedEmojiCount = (translated.match(EMOJI_RE) || []).length;
  if (checkEmojiCount && originalEmojiCount !== translatedEmojiCount) {
    warnings.push(
      `表情符号数量有变化：原文 ${originalEmojiCount} 个，译文 ${translatedEmojiCount} 个`
    );
  }

  const charCount = Array.from(translated).length;
  if (charCount > X_CHAR_LIMIT) {
    warnings.push(
      `译文有 ${charCount} 字符，超过 X 普通账号的 ${X_CHAR_LIMIT} 字符限制（Premium 可更长）`
    );
  }

  return { warnings, charCount, tokens: { originalTokens, translatedTokens } };
}
