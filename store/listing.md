# Chrome Web Store Listing Copy

Copy-paste values for the v0.1.5 submission. The detailed description is plain text ready for the Chrome Web Store description field.

## Basic fields

- **Name**: `X Style Translator (BYOK)`
- **Summary / short description**: `Open-source BYOK Chrome extension for X: translate drafts to natural English and suggest replies in English + native language.`
- **Category**: `Productivity`
- **Language**: `English`
- **Homepage URL**: `https://github.com/pzsoftchen/x-style-translator`
- **Support URL**: `https://github.com/pzsoftchen/x-style-translator/issues`
- **Privacy policy URL**: `https://github.com/pzsoftchen/x-style-translator/blob/main/PRIVACY.md`
- **Contact email**: `pzsoftchen@gmail.com`

## Detailed description

Write on X in any language. Press Space three times in a post or reply composer, review the preview, and replace the draft with natural English in one click.

X Style Translator is an open-source, bring-your-own-key (BYOK) Chrome extension focused on X (Twitter) post and reply composers.

FEATURES

- Translate drafts in the X composer: type in any language and press Space three times quickly to generate natural English copy.
- Preview before replacing: review the translation, character count, and warnings first; then click Replace or Copy.
- Regenerate: click Regenerate for a fresh alternative phrasing of the same draft.
- Reply suggestions: in a reply composer, the extension reads the original post and offers selectable replies in 3 styles (Natural, Concise, Playful).
- Independent bilingual generation: English and native-language replies are written separately in parallel, not translated from each other; native-language options appear first when the original post language matches your configured native language.
- English + your native language: reply suggestions default to English and Chinese (Simplified); choose another native language in Settings, or choose English for English-only suggestions.
- Direct conversational replies: reply options answer the original author directly instead of paraphrasing the post.
- Thread-aware context: reads the original author and visible parent/root posts in the conversation so replies keep the right speaker role and draft intent.
- Optional writing preferences: add extra translation or reply style requirements, up to 500 characters each.

BRING YOUR OWN KEY

Choose OpenAI, DeepSeek, or OpenRouter and enter your own API key in Settings. Requests go directly from the extension to your chosen provider. The developer does not receive your API key, draft text, or original post text.

PRIVACY AND SAFETY

- Your API key and settings are stored only in local browser storage (chrome.storage.local).
- No analytics, advertising, or tracking.
- The extension never sends posts or replies automatically; you always review and click Replace or Use.
- Preserves @mentions, #hashtags, URLs, numbers, and emoji; shows a warning if translated content appears to lose them.
- Open source under the MIT License: https://github.com/pzsoftchen/x-style-translator

REQUIREMENTS

- Desktop Chrome.
- An OpenAI, DeepSeek, or OpenRouter API key (usage is billed by the provider you choose).
- Works on X post and reply composers (x.com and twitter.com); search, direct messages, and email are not supported.
- Not affiliated with X Corp.

## What's new / version notes (v0.1.5)

- Reply suggestions now read the original author and visible parent/root posts in the conversation for better context.
- Replies preserve the draft's speaker role and feedback direction, and avoid adopting the original author's opinion as your own.
- Avoids generic observer phrasing when the user is the creator or provider being discussed.
- Includes the reply quality improvements, independent bilingual generation, native-first ordering, refreshed icon, English UI, configurable native language, and translation Regenerate from earlier versions.

## Graphic assets

- Icon: `icons/icon128.png` (included in the extension package)
- Screenshot 1: `store/screenshots/01-settings.png` (1280×800)
- Screenshot 2: `store/screenshots/02-translation-preview.png` (1280×800)
- Screenshot 3: `store/screenshots/03-reply-suggestions.png` (1280×800)
- Small promo tile: `store/promo/small-promo-440x280.png` (440×280)
