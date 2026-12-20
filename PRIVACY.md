# Privacy Policy — X Style Translator (BYOK)

Last updated: 2026-12-20

This privacy policy describes how the **X Style Translator (BYOK)** Chrome extension handles data for the Chrome Web Store listing.

## What the extension handles

### API keys

Users may enter an API key for OpenAI, DeepSeek, or OpenRouter. The key is stored locally in `chrome.storage.local` on the user's browser. It is sent only to the selected model provider as part of the translation request. The developer does not receive or store the key.

### Text the user chooses to translate or reply to

When the user triggers translation (by pressing the space bar three times in an X compose box), the extension sends the draft text directly from the browser to the model provider selected by the user. The developer does not receive, log, or store the text.

When the user triggers reply suggestions in a reply composer, the extension also reads the original post text, the original author display name/handle, and visible parent/root posts in the same conversation thread from the current page, and sends them together with any draft text directly to the selected provider to generate reply options. The developer does not receive, log, or store the original post text, thread context, or author information.

### Local settings

The extension stores the selected provider, model name, native language, API key, and optional writing preferences locally. It does not use analytics, advertising, or tracking.

## Permissions

- `storage`: save settings and the API key locally
- Host access to `x.com` and `twitter.com`: detect and edit X compose boxes
- Host access to `api.openai.com`, `api.deepseek.com`, and `openrouter.ai`: send translation requests directly to the provider chosen by the user

## Third-party providers

The extension sends translation and reply suggestion requests to the provider chosen by the user. Those providers process the text under their own privacy policies and terms. The extension does not control their data practices.

## Data retention

The developer does not retain user text or API keys. Local settings remain on the user's browser until the user changes them, clears extension data, or uninstalls the extension.

## Security

API keys are stored in local browser storage, not in an encrypted vault. Users should use restricted keys where possible and keep their browser profile secure.

## Changes

If a future version introduces a hosted translation service, account system, or subscription, this policy will be updated before such features are enabled.

## Contact

pzsoftchen@gmail.com
