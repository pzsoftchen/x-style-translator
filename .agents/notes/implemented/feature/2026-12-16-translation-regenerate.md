# Agent Note: 译文支持换一批重新生成

Status: implemented

## 问题

用户对首次生成的英文译文不满意时，只能手动修改或重新触发；缺少基于原文请求另一种自然表达的快捷操作。

## 决策

- `src/lib/prompt.js` 的 `buildUserMessage(text, previousTranslation)` 在已有译文时追加 `<previous_translation>` 块，要求模型在遵守全部规则的前提下给出明显不同的自然英文表达。
- `src/content.js` 在译文预览卡片提供 `Regenerate` 按钮，点击后把上一版译文作为 `previousTranslation` 发送 `TRANSLATE` 消息，并保持原输入框内容不变。
- `src/background.js` 的 `translateFromSettings(rawText, previousTranslation)` 把上一版译文传入提示词；校验仍以原文为准检查保留项、emoji 和 280 字符限制。
- 空输入框或当前卡片仍在处理时不允许重复触发，保持原有错误提示和状态机行为。

## 曾考虑的替代方案

- 每次重新随机生成而不传上一版译文：结果差异不可控，容易重复同一表达，因此不采用。
- 一次请求返回多个译文候选：会增加 token 消耗和面板复杂度，当前用按需换一批更简单。
- 仅在前端替换同义词：无法保证自然度和上下文，因此不采用。

## 后果

- “换一批”会增加一次模型请求，额外消耗用户自己的 API 额度，但由用户主动触发。
- 每次换一批都会使用最新上一版译文作为差异参照，输入框内容不会被修改。
- 仍不会自动发送推文，预览卡片中的复制和替换行为保持不变。

## 验证

- `tests/prompt.test.js` 覆盖 `previous_translation` 提示内容和换一批规则。
- Chrome for Testing 模拟发帖翻译面板验证点击 `Regenerate` 发送新请求并更新译文。
- `npm test`、`npm run check` 和 DAB gates 通过。
