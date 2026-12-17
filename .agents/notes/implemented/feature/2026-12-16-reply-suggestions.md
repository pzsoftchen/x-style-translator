# Agent Note: 回帖时生成多个回复建议

Status: implemented

## 问题

在 X 回复框中写回复时，用户希望扩展能自动读取当前回复的原帖，并给出多条可直接选择的英文和母语回复（默认中文）。用户可能在回复框里已经写了中文草稿，也可能希望回复框为空时直接根据原帖获得候选回复。

## 决策

- 在 `src/lib/composer.js` 增加 `findReplyContext(editor)`：从当前输入框向上查找 `article` 或 `[role="dialog"]`，读取作用域内的 `[data-testid="tweetText"]` 或 `div[dir="auto"].whitespace-pre-wrap`，跳过编辑器自身以及输入框字段容器（`editor.parentElement`）内部的节点，返回原帖文本。回复弹窗的 `[data-composer]` 位于弹窗表面、包含原帖预览，因此不能简单跳过 `[data-composer]` 下的所有节点。
- 三连空格触发方式保持不变。`src/content.js` 在回帖上下文中即使草稿为空也允许触发；有草稿时把草稿作为用户意图发送，无草稿时只发送原帖。
- 回帖上下文发送 `SUGGEST_REPLIES` 消息，携带 `originalPost` 和可选的 `draft`；`src/background.js` 使用按母语生成的 `buildReplySystemPrompt` 与 `buildReplyUserMessage` 请求服务商。提示词明确要求以回复者视角直接回应原帖，不复制或改写原帖为自己发言，并为每种风格同时生成英文和母语版本（母语由设置 `nativeLanguage` 配置，默认中文（简体）；母语为英文时只生成 3 条英文）；草稿为空或只是语言名称（如“中文”）时忽略草稿、直接根据原帖生成回复。
- 模型返回 JSON 对象数组（`style`、`lang` 与 `text`）；`src/lib/replies.js` 的 `parseReplySuggestions` 解析并最多取 6 条，映射为 `Natural / Concise / Playful` 风格和 `English / 母语` 语言标签（`native` 对应配置的母语显示名），`buildReplyOptions` 生成 `{ style, language, text, warnings, charCount }`；有草稿时复用 `validateTranslation` 检查 @ 用户名、# 标签、URL、数字和 280 字符限制（关闭 emoji 数量变化警告，避免生成回复自然添加 emoji 时产生噪音），无草稿时只检查 280 字符限制。
- 预览面板新增多候选模式：标题 `Reply suggestions`，每条候选卡片显示风格标签、文本、字符数、警告以及 `Copy`、`Use` 按钮，底部提供 `Regenerate` 重新生成；只有点击 `Use` 才调用 `replaceEditorText` 替换输入框，不自动发送。
- 原帖文本最多截取 4000 字符发送，草稿继续受 4000 字符上限约束。

## 曾考虑的替代方案

- 只支持有草稿时生成多个英文版本：实现更简单，但用户明确要求空草稿也能根据原帖生成，因此不采用。
- 回帖框获得焦点时自动请求建议：会增加模型调用与费用，且可能在用户没有明确触发时打扰编辑，因此不采用。
- 为每条候选分别请求模型：延迟和费用更高，因此改为一次请求返回 6 条候选（3 种风格 × 英文/母语）。
- 通过 X API 获取原帖：扩展没有 X API 凭据，且需要额外网络请求，因此直接从当前页面 DOM 读取原帖。

## 后果

- 回帖建议依赖 X 页面 DOM 结构；X 改版时 `findReplyContext` 的选择器需要更新，读不到原帖时回帖框为空则不触发、有草稿时继续走翻译流程。
- 原帖文本会随回复建议请求发送给用户选择的模型服务商，`PRIVACY.md` 已同步说明。
- 回帖框为空时三连空格也可触发生成；非回复场景仍然要求草稿非空。
- 每条候选最多 6 条展示（3 种风格 × 英文/母语，默认中文；母语为英文时 3 条），用户仍可在点击 `Use` 前检查译文和警告。

## 验证

- `tests/replies.test.js` 覆盖消息构造、JSON/代码围栏/编号列表解析、候选截断、草稿保留项校验和长度警告。
- `tests/composer.test.js` 覆盖 `findReplyContext` 的文章/弹窗上下文场景、跳过 composer 内容以及无回复上下文返回 `null`。
- `tests/providers.test.js` 覆盖自定义系统提示词、用户消息和生成参数。
- Chrome for Testing 模拟回帖 DOM：有草稿和空草稿两种模式都能展示 6 条带风格和语言标签的候选并替换输入框，请求体分别包含和不包含 `<draft>`；“换一批”会重新发送请求；切换母语时可生成英文 + 对应母语（英文母语只生成 3 条），模拟回复带 emoji 时不再产生 emoji 数量警告。
- 真实 X 回复弹窗（已登录 Chrome，`x.com/compose/post?in_reply_to=...`）：读取原帖成功，三连空格生成 6 条候选（英文和母语各 3 条），点击 `Use` 替换输入框成功；测试草稿随后已清空。
- `npm test`、`npm run check`、`npx --yes @saydone/dab@0.2.2 detect --strict` 和 `node scripts/dab-check.mjs --strict` 通过。
