# Chrome Web Store Privacy Practices

Copy-paste answers for the Privacy practices tab for v0.1.5.

## Single purpose description

Translate drafts typed into X post/reply composers into natural English, and generate selectable reply suggestions in English and the user's configured native language, using the user's own model provider API key. The extension only operates when the user triggers it in an X composer and never sends content automatically.

## Permission justification

- **storage**: Stores the user's provider selection, model name, API key, native language, and optional writing preferences locally in `chrome.storage.local` so settings persist across browser sessions. Data is not synced or sent to the developer.
- **Host permission `https://x.com/*`**: Injects the content script on X to detect post/reply composers, read the current original post text when the user triggers reply suggestions, and replace/reuse the draft at the user's request.
- **Host permission `https://twitter.com/*`**: Same X composer support for users redirected through the legacy twitter.com domain.
- **Host permission `https://api.openai.com/*`**: Handles the extension service worker request to the OpenAI API when the user selects OpenAI and triggers translation or reply suggestions.
- **Host permission `https://api.deepseek.com/*`**: Handles the extension service worker request to the DeepSeek API when the user selects DeepSeek and triggers translation or reply suggestions.
- **Host permission `https://openrouter.ai/*`**: Handles the extension service worker request to the OpenRouter API when the user selects OpenRouter and triggers translation or reply suggestions.

## Remote code

**No, I am not using remote code.** All executable JavaScript is packaged inside the extension. Model API responses are treated as text data only and are never executed or injected as code. No external scripts, CDN scripts, or eval are used.

## Data usage disclosures

Select the categories matching the dashboard definitions:

- **Website content**: Text typed into the X composer (draft) and, for reply suggestions, the original post text, the original author display name/handle, and visible parent/root posts in the same conversation thread read from the current X page.
- **Authentication information**: The third-party model provider API key entered by the user (OpenAI, DeepSeek, or OpenRouter).

If the dashboard treats X drafts/original posts as **Personal communications**, disclose that category as well with the same explanation below.

### How data is used and shared

- Translation and reply suggestion text is sent directly from the user's browser to the model provider selected by the user, solely to generate the requested translation or reply suggestions.
- The API key is stored locally and sent only to the selected provider to authenticate the user's own request.
- The developer does not receive, store, sell, or share user text or API keys.
- No analytics, advertising, tracking, or sale of data.
- Local settings and API key remain in browser storage until the user changes them, clears extension data, or uninstalls the extension.

### Certifications

- Data is not used or transferred for purposes unrelated to the extension's single purpose.
- Data is not used or transferred to determine creditworthiness or for lending purposes.
- Data is not sold.
- Data handling complies with the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Privacy policy

`https://github.com/pzsoftchen/x-style-translator/blob/main/PRIVACY.md`

## Contact

`pzsoftchen@gmail.com`
