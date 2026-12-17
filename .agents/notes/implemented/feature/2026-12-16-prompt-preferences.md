# Agent Note: 开放受限的写作偏好配置

Status: implemented

## 问题

用户希望调整翻译和回复建议的语气或风格，例如更口语、更简短或不要太正式。直接开放完整 System Prompt 编辑虽然灵活，但容易破坏回复建议的 JSON 输出格式和核心保留规则，增加支持成本。

## 决策

- 设置页增加两个可选文本域：`Translation preferences` 和 `Reply suggestion preferences`，最多 500 字符，分别保存到 `chrome.storage.local` 的 `translationPreference` 和 `replyPreference`。
- 内置提示词保持固定；`withUserPreferences` 将非空偏好 trim 并截断到 500 字符后追加到提示词末尾，用 `<user_preferences>` 标签包裹，并明确要求不与上方固定规则冲突。
- `src/lib/prompt.js` 提供 `buildTranslationSystemPrompt(preference)`；`src/lib/replies.js` 提供 `buildReplySystemPrompt(preference)`。
- `src/background.js` 从设置读取偏好，分别用于翻译和回复建议请求；留空时与默认提示词完全一致。

## 曾考虑的替代方案

- 开放完整 System Prompt 编辑：会破坏回复建议的 JSON 数组输出约定，也可能删除保留 @、URL、数字等核心规则，因此不采用。
- 不开放任何提示词配置：实现最简单，但无法满足用户对语气和风格的个性化需求。
- 按服务商分别保存偏好：会增加设置界面和存储复杂度，当前全局偏好已足够。

## 后果

- 偏好内容只保存在本地并随请求发送给用户选择的服务商，`PRIVACY.md` 已同步说明。
- 偏好是附加信息，不能覆盖固定输出格式；最长 500 字符，避免提示词无限增长。
- 设置页和 `src/background.js` 的默认设置对象需要保持 `translationPreference`、`replyPreference` 一致。

## 验证

- `tests/prompt.test.js` 覆盖空偏好返回默认提示词、偏好追加和 500 字符截断。
- `tests/replies.test.js` 覆盖回复提示词偏好追加。
- Chrome for Testing：设置页保存 `translationPreference` / `replyPreference` 到 `chrome.storage.local`，回复建议请求的 system prompt 包含对应 `<user_preferences>`，风格标签和 `Regenerate` 正常显示及重新请求。
- `npm test`、`npm run check`、`npx --yes @saydone/dab@0.2.2 detect --strict` 和 `node scripts/dab-check.mjs --strict` 通过。
