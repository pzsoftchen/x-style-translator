English | [简体中文](README.zh.md)

# X Style Translator (BYOK)

An open-source BYOK Chrome extension focused on X (Twitter) post and reply composers:

- **BYOK**: use your own OpenAI / DeepSeek / OpenRouter API key
- Write in Chinese (or any other language) in an X composer and **press Space three times quickly**
- Generates natural English X-style copy and shows a preview first
- In replies, automatically reads the original post and generates selectable reply suggestions (3 styles × English/native language, default Chinese; follows the draft intent when a draft exists, otherwise generates from the original post); English and native-language suggestions are generated independently in parallel, and native suggestions are shown first when the original post language matches your configured native language; it also uses the original author and visible parent/root posts in the thread to keep the context and the draft speaker role
- Review and click "Replace" to update the draft; it never sends automatically
- The API key is stored only in local `chrome.storage.local` and is never sent to the developer's server
- The extension UI is in English; reply suggestions support a configurable native language

Current scope: desktop Chrome only, and only X post/reply composers. Mobile is out of scope for now.

> This project is not affiliated with X Corp.

## Install (Developer mode)

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** in the top-right corner
3. Click **Load unpacked**
4. Select this project directory (`x-style-translator`)
5. The settings page opens automatically after installation; if not, click the extension icon in the toolbar

After installing or updating the extension, refresh any open X tabs so the new content script takes effect.

## Configuration

1. Select a provider: OpenAI / DeepSeek / OpenRouter
2. Enter the matching API key
   - OpenAI: <https://platform.openai.com/api-keys>
   - DeepSeek: <https://platform.deepseek.com/api_keys>
   - OpenRouter: <https://openrouter.ai/keys>
3. Confirm the model name and defaults:
   - OpenAI: `gpt-4o-mini`
   - DeepSeek: `deepseek-chat`
   - OpenRouter: `openai/gpt-4o-mini`
4. Click **Test connection**; it sends a sample text and displays the translation result
5. Select your native language (default: Chinese (Simplified)); reply suggestions provide English + native language versions, or English only when English is selected
6. Click **Save settings**
7. Optional: fill in the **Writing preferences (optional)** fields for extra translation and reply-suggestion requirements; leave blank for default prompts, max 500 characters, stored locally only

Switching providers clears the current key field so a key is not sent to the wrong provider. Re-enter the matching key and save after switching.

## Usage

1. Open <https://x.com> and type Chinese (or another language) into a post or reply composer
2. Press Space three times quickly (within about 0.9 seconds)
3. A preview card appears near the composer with the English translation, character count, and possible warnings
4. Review it and click **Replace**, or click **Copy** to handle it yourself; click **Regenerate** for another translation

If X does not accept automatic replacement, the extension tries to copy the translation and tells you to paste it manually.

Triple Space works in reply composers too: the extension reads the current original post and offers selectable replies (3 styles, each in English and your native language; Chinese by default, English only when English is selected). With a draft it generates versions following the draft intent; with an empty draft it generates from the original post. Only clicking **Use** replaces the composer, and it never sends automatically; click **Regenerate** for another batch.

## Security and quality details

- The API key is stored only in `chrome.storage.local`; it is not written to sync storage, logged, or sent to the developer's server
- Requests are sent directly from the MV3 service worker to the selected model provider
- Reply suggestions read the original post text from the current page only; it is sent with the draft only to the selected model provider, never to the developer's server
- Preserves `@mentions`, `#hashtags`, URLs, numbers, and emoji; warnings are shown if the translation appears to lose them
- Warns when a translation exceeds the standard 280-character X limit
- Model output is cleaned (code fences and common "Translation:" prefixes are removed)
- Writing preferences are stored only in `chrome.storage.local` and appended as extra requirements to the built-in prompts without changing the output format or core preservation rules
- Never sends posts automatically and does not modify anything outside the composer
- Minimal permissions: only the X sites, the three model provider domains, and `storage`

## Known limitations

- Only matches X post/reply composers (the new `<textarea>` inside `[data-composer]` and the legacy `tweetTextarea_*` contenteditable); search, DMs, and email are not supported
- Reply suggestions depend on the current page DOM to read the original post (`article`, or `tweetText` / `div[dir="auto"].whitespace-pre-wrap` inside the reply dialog); if the original post cannot be read, the translation flow remains available or a missing-post error is shown
- X's DOM may change at any time; selectors need updating if triggering stops working
- If the composer content changes while a preview is open, the translation is discarded to avoid overwriting new content
- Default model names may change with providers; if a model is not found, change it in settings to one available to your account
- The API key is stored in local storage, not an encrypted vault; anyone with access to the browser profile could theoretically read it, so use restricted keys
- Not every model follows preservation rules for @mentions and links strictly; rely on the preview warnings
- There is currently no backend, account, or subscription; this is a pure BYOK version

## Development and testing

Requires Node.js 24.9+ (used by tests and DAB gates). The extension itself has no build step.

```bash
npm test
npm run check
npm run release:check
```

Directory layout:

```text
x-style-translator/
├── manifest.json          # MV3 manifest
├── options.html/css/js    # Settings page
├── src/
│   ├── background.js      # Service worker: read key, call model, validate result
│   ├── content.js         # X page: triple Space, preview, replace composer
│   ├── content.css        # Preview card styles
│   └── lib/
│       ├── composer.js    # X composer detection, reading, and replacement
│       ├── languages.js   # Native language list and lookup
│       ├── panel-position.js # Position preview panel near the composer
│       ├── prompt.js      # X-style prompt and output cleanup
│       ├── providers.js   # BYOK provider configuration and request builder
│       ├── replies.js     # Reply suggestion prompts and result parsing
│       └── validate.js    # Preservation and length checks
├── tests/                 # Node unit tests
└── icons/
```

## Preparing for future Freemium

The current code keeps the translation source in `src/lib/providers.js` and `src/background.js`:

- Phase 1: BYOK, the extension calls model providers directly
- Phase 2: add a `HostedProvider` in background that calls your `/v1/translate`
- Phase 3: add accounts, quotas, and subscriptions; BYOK remains available and users can fall back to their own key after cancelling

To stay compatible with future phases:

- Use stable IDs for `style` (currently fixed in the system prompt); do not build prompts directly in the UI
- Keep `provider`, `model`, `warnings`, and `charCount` in responses; `quota` can be added later
- Only the service worker should make model requests, whether BYOK or hosted
- When hosted, API keys stay on the server and the extension never touches your own model key

## Privacy

See [PRIVACY.md](PRIVACY.md). In the current BYOK version, the developer does not receive user input text; text is sent directly from the extension to the model provider selected by the user.

## Release

See [docs/releasing.md](docs/releasing.md) for pre-release checks, versioning, tags, GitHub Releases, and Chrome Web Store upload steps.

## License

This project is licensed under the [MIT License](LICENSE).
