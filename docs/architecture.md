<!-- DAB 只创建这个骨架；此后它是项目维护的文档，DAB 不会覆盖。 -->
# 架构

## 项目事实

- 项目：x-style-translator
- 语言：javascript
- 包管理器：npm
- 源码目录：src、tests

### 顶层布局

- `src/` — Chrome 扩展运行时源码：`background.js`（service worker）、`content.js` 与 `content.css`（X 页面脚本和样式）、`lib/`（编辑框适配、面板定位、提示词、服务商、回复建议、校验），入口见 `manifest.json`。
- `tests/` — Node 单元测试，覆盖编辑框适配、面板定位、提示词、服务商请求/响应解析、回复建议解析和译文校验，由 `npm test` 执行。

## 系统目的

为在 X（Twitter）网页端发帖或回复框输入中文或其他语言内容的用户，使用其自己的 OpenAI、DeepSeek 或 OpenRouter API Key 生成自然的英文 X 文案。
扩展先显示预览，由用户决定替换输入框或复制，不会自动发送推文。

## 组成

- `manifest.json`：MV3 清单，注册 service worker `src/background.js`、在 x.com/twitter.com 以 `document_idle` 运行的 content script、选项页 `options.html`，并申请 `storage` 与 X 站点及三家服务商域名权限。
- `src/background.js`：处理 `TRANSLATE`、`SUGGEST_REPLIES` 和 `OPEN_OPTIONS` 消息；读取 `chrome.storage.local` 设置（含母语和可选翻译/回复写作偏好），校验输入，调用服务商，校验译文或生成回复建议；在扩展安装和点击工具栏图标时打开选项页。
- `src/content.js`：在 X 页面监听按键，三连空格触发翻译或回帖建议，展示预览/候选卡片与警告（卡片跟随输入框定位，回复候选带风格和语言标签、“换一批”），处理复制和替换输入框。
- `src/lib/composer.js`：识别 X 输入框（新版 `[data-composer]` 内的 `<textarea>` 与旧版 `[data-testid^="tweetTextarea_"]` 内的 contenteditable），读取文本、读取回帖原帖并执行替换。
- `src/lib/panel-position.js`：计算预览卡片相对输入框的位置，优先放在下方，空间不足放上方，并限制在视口内。
- `src/lib/languages.js`：定义可选母语列表（默认中文（简体））和语言代码/名称解析。
- `options.html`、`options.js`、`options.css`：设置页，读写服务商、API Key、模型、母语和可选写作偏好，执行连接测试并展示结果。
- `src/lib/providers.js`：定义三个服务商预设（base URL、默认模型、Key 链接），构造 OpenAI 兼容的 `/chat/completions` 请求并解析响应。
- `src/lib/prompt.js`：提供系统提示词、把用户文本包进 `<text>` 标签、把可选写作偏好追加到提示词、清洗模型输出中的代码围栏和常见前缀。
- `src/lib/replies.js`：根据母语生成回复建议系统提示词、把可选写作偏好追加到回复提示词、构造原帖/草稿消息，解析最多 6 条带风格和语言的候选回复并校验草稿保留项与字符数。
- `src/lib/validate.js`：检查译文是否保留 @ 用户名、# 标签、URL、数字和 emoji 数量，并检查 280 字符限制，返回警告列表和字符数。
- `tests/`：使用 `node --test` 测试编辑框适配、面板定位、提示词、服务商、回复建议和校验模块。

## 运行时流程

1. 用户在 X 发帖或回复输入框（新版 `[data-composer]` 内的多行 `<textarea>`，或旧版 `[data-testid^="tweetTextarea_"]` 内的 contenteditable）快速连按三次空格；`src/content.js` 在 900ms 窗口内识别触发。发帖上下文发送 `TRANSLATE`；回帖上下文通过 `findReplyContext` 读取原帖文本后发送 `SUGGEST_REPLIES`（草稿可为空）。
2. `src/background.js` 从 `chrome.storage.local` 读取 `provider`、`apiKey`、`model`、`nativeLanguage` 以及可选写作偏好，经 `buildChatRequest` 生成请求，以 45 秒超时 `fetch` 所选服务商的 `/chat/completions`；译文使用 `SYSTEM_PROMPT` 加翻译偏好，回复建议使用按母语生成的 `buildReplySystemPrompt` 加回复偏好和 `buildReplyUserMessage`。
3. `parseChatResponse` 清洗模型输出：译文经 `validateTranslation` 生成警告和字符数并返回 `{ text, warnings, charCount, provider, model }`；回复建议经 `buildReplyOptions` 返回最多 6 条带 `style` 和 `language` 的 `{ style, language, text, warnings, charCount }`（母语为英文时返回 3 条英文候选）；错误统一映射为 `{ ok: false, error }`。
4. `src/content.js` 重新读取输入框，内容未变时在输入框附近显示结果并在滚动或窗口缩放时重新定位。译文显示单条预览，“换一批”会把上一版译文作为 `previousTranslation` 发送以请求不同表达；回复建议显示最多 6 条带风格和语言标签的候选卡片，点击“使用”才替换输入框，点击“复制”复制该条，“换一批”重新请求候选；均不自动发送。用户点击“替换输入框”后，`textarea` 通过 `insertText` 或原生 value setter + `input`/`change` 事件替换，旧版 contenteditable 依次尝试 `insertText` 和 `paste` 事件，失败时退回复制译文。
5. 设置页 `options.js` 将修改后的设置写入 `chrome.storage.local`；连接测试保存设置并向 background 发送示例文本的 `TRANSLATE` 消息。
6. 扩展安装（`onInstalled` 的 `install`）或点击工具栏图标时，background 打开选项页；content script 的“打开设置”按钮发送 `OPEN_OPTIONS`。

## 模块边界

- `src/lib/prompt.js`、`providers.js`、`validate.js`、`panel-position.js`、`replies.js`、`languages.js` 不访问 `chrome.*` 或 DOM，仅提供纯函数形式的提示词、请求构造/解析、译文校验、面板定位计算、回复建议解析和母语列表，可在 Node 中测试；`src/lib/composer.js` 封装编辑框 DOM 识别、读取原帖和替换，不访问 `chrome.*`，通过 `globalThis.XSTComposer` 提供给 content script，`panel-position.js` 通过 `globalThis.XSTPanelPosition` 提供给 content script。
- `src/background.js` 是唯一读取 API Key 并发起模型网络请求的模块，通过 `chrome.runtime` 消息与 content script、选项页通信。
- `src/content.js` 只操作 X 页面 DOM 和预览 UI，不读取 `chrome.storage`，也不接触 API Key。
- `options.js` 直接读写 `chrome.storage.local`，并与 background 共享 `src/lib/providers.js` 的服务商配置。
- 默认设置 `{ provider: "openai", apiKey: "", model: "", nativeLanguage: "zh", translationPreference: "", replyPreference: "" }` 分别定义在 `src/background.js` 和 `options.js`，修改时需保持一致。

## 扩展点

- 服务商预设和默认模型集中在 `PROVIDERS`（`src/lib/providers.js`），`options.js` 与 `background.js` 都通过 `getProvider` 读取。
- 提示词与输出清洗集中在 `SYSTEM_PROMPT`、`buildUserMessage`（含基于上一版译文的换一批提示）、`withUserPreferences`、`buildTranslationSystemPrompt`、`normalizeModelOutput`（`src/lib/prompt.js`）。
- 回复建议提示词、偏好追加、用户消息与结果解析集中在 `REPLY_SYSTEM_PROMPT`、`buildReplySystemPrompt`、`buildReplyUserMessage`、`parseReplySuggestions`、`buildReplyOptions`（`src/lib/replies.js`）。
- 译文保留项和长度规则集中在 `validateTranslation` 与 `X_CHAR_LIMIT`（`src/lib/validate.js`）。
- X 输入框选择器、原帖读取与读写替换逻辑集中在 `src/lib/composer.js`，预览面板定位算法集中在 `src/lib/panel-position.js`；页面触发和交互入口在 `src/content.js` 的 `onKeyDown`、`translateEditor`、`onUiClick`；消息类型 `TRANSLATE`、`SUGGEST_REPLIES` 与 `OPEN_OPTIONS` 定义在 `src/background.js`。
- 设置项和交互入口在 `options.html` 与 `options.js`。

## 不变量

- API Key 只保存在 `chrome.storage.local`，由 background 发送给所选服务商的 `Authorization` 头；不写入同步存储，不打印到日志，不发送到开发者服务器。
- 模型请求只由 `src/background.js` 发起；content script 不访问存储或 API Key。
- 扩展不自动发送推文，只提供预览、复制和用户点击后的输入框替换。
- 用户在预览期间修改输入框时，译文被丢弃，不覆盖新内容。
- 输入上限为 4000 字符，在 content script 和 background 两侧都检查；模型请求超时为 45 秒。
- 系统提示词要求保留原文事实、@ 用户名、# 标签、URL、数字、emoji 和原始换行，并只输出最终英文文本；`validateTranslation` 对缺失项和超过 280 字符给出警告。
- 回帖建议读取的原帖文本只在回帖上下文中从当前页面 DOM 获取，并仅与草稿一起发送给用户选择的服务商，不发送到开发者服务器。
- 回帖建议最多返回 6 条候选（3 种风格 × 英文/母语，默认中文；母语为英文时返回 3 条），必须由用户点击“使用”才会替换输入框，不会自动发送；写作偏好只作为附加要求追加，不能覆盖固定输出格式规则。
- 回帖建议以回复者视角直接回应原帖，不复制或改写原帖作为用户自己的发言，并为每种风格同时提供英文和母语版本；草稿为空或只是语言名称时忽略草稿。提示词要求模型静默分析原帖作者的真实观点、立场和语气（含反讽和引用他人观点），基于整帖结论而非关键词回复，不编造原帖没有的细节，避免 AI/顾问式套话，并使用自然的 X 回复语气。中英文/母语候选由两个并行独立请求分别生成，再按风格交错合并；母语为 English 时只发送英文请求。后台用 `chrome.i18n.detectLanguage` 检测原帖语言，与配置母语比较：一致时合并顺序为母语候选在前、英文在后；不一致或检测不可用时英文在前。回帖上下文同时读取直接原帖作者信息和同一对话线程中可见的父帖/根帖（status 页面从回复框所在 article 向前收集，最多 4 条且限制总长度）；提示词以草稿为说话人角色和方向的权威依据，禁止反转感谢/求反馈方向、冒用原帖作者观点或使用旁观者口吻。
- 扩展界面文案（设置页、预览/候选面板、按钮、toast、错误和警告消息）使用英文，母语选项使用英文语言名称。
- 权限保持最小化：`storage`、X 站点和三家服务商域名（`manifest.json`、`PRIVACY.md`）。

## 验证

- 测试：`npm test`
- 语法检查：`npm run check`
- 构建：无构建步骤，Chrome 直接加载本目录（README.md）。
- Lint/Typecheck：仓库未提供独立脚本；`npm run check` 对源文件执行 `node --check` 语法检查。
- 门禁：`node scripts/dab-check.mjs --strict`（code 门禁运行 `npm test` 与 `npm run check`）
- 手工检查：在 Chrome 开发者模式加载扩展，配置 API Key 后在 X 发帖或回复框连按三次空格，检查预览、替换/复制和错误提示（README.md）。
