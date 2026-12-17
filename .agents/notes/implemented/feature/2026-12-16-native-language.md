# Agent Note: 可配置母语用于回帖建议第二语言

Status: implemented

## 问题

回帖建议的第二个语言原本固定为简体中文，非中文母语的用户无法得到“英文 + 自己母语”的候选版本。

## 决策

- 设置页增加“母语”选择框，可选语言集中在 `src/lib/languages.js` 的 `NATIVE_LANGUAGES`，默认 `zh`（中文（简体））。
- 设置保存到 `chrome.storage.local` 的 `nativeLanguage` 字段，并同步到 `background.js` 与 `options.js` 的默认设置。
- 回帖提示词按母语动态生成：非英文母语提供 3 种风格 × 英文/母语共 6 条候选；母语为英文时只提供 3 条英文候选。
- 解析结果中的 `lang` 为 `native` 时映射到配置母语的显示名；`en` 映射为 `English`，候选卡片继续显示“风格 · 语言”标签。
- 写作偏好、翻译流程和发送给服务商的数据流保持不变。

## 曾考虑的替代方案

- 固定中文：实现最简单，但无法服务非中文母语用户。
- 让用户手写第二语言名称：容易拼写错误，模型和 UI 需要额外校验，因此改为固定语言列表。
- 同时支持自定义语言代码：增加设置界面和翻译标签复杂度，当前内置列表覆盖常用语言即可。

## 后果

- 非中文母语用户可以在设置里选择日本語、한국어、Español 等语言，获得英文 + 母语回复候选。
- 选择 English 时只返回 3 条英文候选，避免重复。
- 新增 `src/lib/languages.js` 已加入语法检查、发布检查和发布包文件列表。
- 设置值保存在本地，`PRIVACY.md` 已列出母语设置。

## 验证

- `tests/languages.test.js` 覆盖默认语言、代码/名称查找和未知值回退。
- `tests/replies.test.js` 覆盖日语母语提示词和 `native` 语言标签映射，以及英文母语的 3 条英文模式。
- `npm test`、`npm run check`、`npm run release:check` 和 strict DAB gates 通过。
