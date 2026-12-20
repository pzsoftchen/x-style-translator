# Agent Note: 回帖建议读取对话线程上下文并保持说话人角色

Status: implemented

## 问题

真实回复场景中，原帖作者 Matt 发帖称赞插件的三连空格触发（`three taps of Space to get natural English, i like that trigger`），用户草稿是 `thanks, 希望能收到你的反馈。`。旧实现只把直接原帖文本和草稿发给模型，没有告诉模型对话根帖/父帖上下文和双方角色；生成的回复出现两类问题：把“希望收到你的反馈”反转成“用着有反馈再告诉你”，以及把原帖作者的“喜欢触发器”当成用户自己的观点说“确实顺手”。

## 决策

- `src/lib/composer.js` 的 `findReplyContext(editor, options)` 在保留直接原帖文本的同时：
  - 从 `[data-testid="User-Name"]` 或作者链接提取直接原帖作者显示名和 handle，返回 `author`。
  - 在 `includePreviousPosts` 开启时，从回复框所在 `article` 向前收集同一线程的父帖/根帖（最多 4 条，沿 previousElementSibling 和祖先层级最多 3 层），返回 `thread` 数组，每项包含 `author` 与 `text`。
  - 保持回复框输入容器（`editor.parentElement`）和编辑器内容排除，不读取草稿为上下文。
- `src/content.js` 在非 dialog 的 `/status/` 页面开启 `includePreviousPosts`，发送 `SUGGEST_REPLIES` 时携带 `originalAuthor` 和 `threadContext`；`Regenerate` 复用同一上下文。
- `src/background.js` 新增 `normalizeThreadContext` 对线程上下文限制最多 6 条、总长度 4000 字符并裁剪作者信息；`src/lib/replies.js` 的 `buildReplyUserMessage` 输出可选 `<original_author>` 和 `<thread_context>`（格式 `[author] text`）。
- 回帖提示词增加角色和方向约束：
  - 草稿决定说话人角色和方向；草稿感谢/请求反馈时，所有语言版本必须保持该方向，禁止反转为“之后我告诉你反馈”。
  - 不把原帖作者的观点/经历当成用户自己的观点，除非草稿明确表达。
  - 结合 `<thread_context>` 和 `<original_author>` 判断角色；如果线程显示用户是讨论对象的作者/创建者，按作者/提供方口吻回复，不用旁观者或第一次见产品的口吻（如 `sounds like...`）。
- 保持现有的中英文并行独立生成、母语优先排序、JSON 输出格式和草稿 token 校验不变。

## 曾考虑的替代方案

- 读取原博主主页历史帖子：需要额外网络/滚动或 API，DOM 脆弱且引入无关上下文和隐私范围，因此不采用；只读取当前对话可见的父帖/根帖。
- 仅在提示词中强调“不要反转草稿”，不提供线程上下文：无法让模型知道用户是插件作者，也不能可靠解决“旁观者口吻”，因此同时增加线程上下文和角色约束。
- 对原帖/草稿做本地角色规则硬编码：难以覆盖多语言和复杂对话，交给模型结合显式标签判断更通用。

## 后果

- 回复框在回复帖子详情页时会多读取同线程可见父帖/根帖，发送给用户选择的模型服务商，增加少量输入 token；单条线程上下文最多 4000 字符。
- 提示词包含作者和线程标签时，模型能区分原帖作者、用户和对话上下文，减少角色反转和冒用观点；没有线程上下文时仍保持原有直接回复能力。
- `findReplyContext` 返回结构扩展为 `{ text, author, thread }`，旧调用方仍需以 `replyContext.text` 判断回复模式。

## 验证

- `tests/composer.test.js` 覆盖作者提取、线程父帖收集、跳过输入框内容以及默认不读取父帖。
- `tests/replies.test.js` 覆盖 `<original_author>` / `<thread_context>` 渲染以及角色、方向、旁观者口吻和线程上下文提示词断言。
- Chrome for Testing 模拟线程页面验证：请求体包含父帖上下文和作者信息，草稿方向被保留。
- `npm test`：83 passed，0 failed；`npm run check`、`npm run release:check` 和 `notes verify` 通过。
