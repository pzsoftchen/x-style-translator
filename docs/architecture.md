<!-- DAB 只创建这个骨架；此后它是项目维护的文档，DAB 不会覆盖。 -->
# 架构

## 项目事实

- 项目：x-style-translator
- 语言：javascript
- 包管理器：npm
- 源码目录：src、tests

### 顶层布局

- `src/` — Chrome 扩展运行时源码：`background.js`（service worker）、`content.js` 与 `content.css`（X 页面脚本和样式）、`lib/`（编辑框适配、面板定位、提示词、服务商、校验），入口见 `manifest.json`。
- `tests/` — Node 单元测试，覆盖编辑框适配、提示词、服务商请求/响应解析和译文校验，由 `npm test` 执行。

## 系统目的

为在 X（Twitter）网页端发帖或回复框输入中文或其他语言内容的用户，使用其自己的 OpenAI、DeepSeek 或 OpenRouter API Key 生成自然的英文 X 文案。
扩展先显示预览，由用户决定替换输入框或复制，不会自动发送推文。

## 组成

- `manifest.json`：MV3 清单，注册 service worker `src/background.js`、在 x.com/twitter.com 以 `document_idle` 运行的 content script、选项页 `options.html`，并申请 `storage` 与 X 站点及三家服务商域名权限。
- `src/background.js`：处理 `TRANSLATE` 和 `OPEN_OPTIONS` 消息；读取 `chrome.storage.local` 设置，校验输入，调用服务商并校验译文；在扩展安装和点击工具栏图标时打开选项页。
- `src/content.js`：在 X 页面监听按键，三连空格触发翻译，展示预览卡片与警告（卡片跟随输入框定位），处理复制和替换输入框。
- `src/lib/composer.js`：识别 X 输入框（新版 `[data-composer]` 内的 `<textarea>` 与旧版 `[data-testid^="tweetTextarea_"]` 内的 contenteditable），读取文本并执行替换。
- `src/lib/panel-position.js`：计算预览卡片相对输入框的位置，优先放在下方，空间不足放上方，并限制在视口内。
- `options.html`、`options.js`、`options.css`：设置页，读写服务商、API Key 和模型设置，执行连接测试并展示结果。
- `src/lib/providers.js`：定义三个服务商预设（base URL、默认模型、Key 链接），构造 OpenAI 兼容的 `/chat/completions` 请求并解析响应。
- `src/lib/prompt.js`：提供系统提示词、把用户文本包进 `<text>` 标签、清洗模型输出中的代码围栏和常见前缀。
- `src/lib/validate.js`：检查译文是否保留 @ 用户名、# 标签、URL、数字和 emoji 数量，并检查 280 字符限制，返回警告列表和字符数。
- `tests/`：使用 `node --test` 测试编辑框适配、面板定位、提示词、服务商和校验模块。

## 运行时流程

1. 用户在 X 发帖或回复输入框（新版 `[data-composer]` 内的多行 `<textarea>`，或旧版 `[data-testid^="tweetTextarea_"]` 内的 contenteditable）快速连按三次空格；`src/content.js` 在 900ms 窗口内识别触发并发送 `TRANSLATE` 消息。
2. `src/background.js` 从 `chrome.storage.local` 读取 `provider`、`apiKey`、`model`，经 `buildChatRequest` 生成请求，以 45 秒超时 `fetch` 所选服务商的 `/chat/completions`。
3. `parseChatResponse` 清洗模型输出，`validateTranslation` 生成警告和字符数，background 返回 `{ ok: true, text, warnings, charCount, provider, model }`；错误统一映射为 `{ ok: false, error }`。
4. `src/content.js` 重新读取输入框，内容未变时在输入框附近显示预览，并在滚动或窗口缩放时重新定位；用户点击“替换输入框”后，`textarea` 通过 `insertText` 或原生 value setter + `input`/`change` 事件替换，旧版 contenteditable 依次尝试 `insertText` 和 `paste` 事件，失败时退回复制译文。
5. 设置页 `options.js` 将修改后的设置写入 `chrome.storage.local`；连接测试保存设置并向 background 发送示例文本的 `TRANSLATE` 消息。
6. 扩展安装（`onInstalled` 的 `install`）或点击工具栏图标时，background 打开选项页；content script 的“打开设置”按钮发送 `OPEN_OPTIONS`。

## 模块边界

- `src/lib/prompt.js`、`providers.js`、`validate.js`、`panel-position.js` 不访问 `chrome.*` 或 DOM，仅提供纯函数形式的提示词、请求构造/解析、译文校验和面板定位计算，可在 Node 中测试；`src/lib/composer.js` 封装编辑框 DOM 识别、读取和替换，不访问 `chrome.*`，通过 `globalThis.XSTComposer` 提供给 content script，`panel-position.js` 通过 `globalThis.XSTPanelPosition` 提供给 content script。
- `src/background.js` 是唯一读取 API Key 并发起模型网络请求的模块，通过 `chrome.runtime` 消息与 content script、选项页通信。
- `src/content.js` 只操作 X 页面 DOM 和预览 UI，不读取 `chrome.storage`，也不接触 API Key。
- `options.js` 直接读写 `chrome.storage.local`，并与 background 共享 `src/lib/providers.js` 的服务商配置。
- 默认设置 `{ provider: "openai", apiKey: "", model: "" }` 分别定义在 `src/background.js` 和 `options.js`，修改时需保持一致。

## 扩展点

- 服务商预设和默认模型集中在 `PROVIDERS`（`src/lib/providers.js`），`options.js` 与 `background.js` 都通过 `getProvider` 读取。
- 提示词与输出清洗集中在 `SYSTEM_PROMPT`、`buildUserMessage`、`normalizeModelOutput`（`src/lib/prompt.js`）。
- 译文保留项和长度规则集中在 `validateTranslation` 与 `X_CHAR_LIMIT`（`src/lib/validate.js`）。
- X 输入框选择器与读写替换逻辑集中在 `src/lib/composer.js`，预览面板定位算法集中在 `src/lib/panel-position.js`；页面触发和交互入口在 `src/content.js` 的 `onKeyDown`、`translateEditor`、`onUiClick`；消息类型 `TRANSLATE` 与 `OPEN_OPTIONS` 定义在 `src/background.js`。
- 设置项和交互入口在 `options.html` 与 `options.js`。

## 不变量

- API Key 只保存在 `chrome.storage.local`，由 background 发送给所选服务商的 `Authorization` 头；不写入同步存储，不打印到日志，不发送到开发者服务器。
- 模型请求只由 `src/background.js` 发起；content script 不访问存储或 API Key。
- 扩展不自动发送推文，只提供预览、复制和用户点击后的输入框替换。
- 用户在预览期间修改输入框时，译文被丢弃，不覆盖新内容。
- 输入上限为 4000 字符，在 content script 和 background 两侧都检查；模型请求超时为 45 秒。
- 系统提示词要求保留原文事实、@ 用户名、# 标签、URL、数字、emoji 和原始换行，并只输出最终英文文本；`validateTranslation` 对缺失项和超过 280 字符给出警告。
- 权限保持最小化：`storage`、X 站点和三家服务商域名（`manifest.json`、`PRIVACY.md`）。

## 验证

- 测试：`npm test`
- 语法检查：`npm run check`
- 构建：无构建步骤，Chrome 直接加载本目录（README.md）。
- Lint/Typecheck：仓库未提供独立脚本；`npm run check` 对源文件执行 `node --check` 语法检查。
- 门禁：`node scripts/dab-check.mjs --strict`（code 门禁运行 `npm test` 与 `npm run check`）
- 手工检查：在 Chrome 开发者模式加载扩展，配置 API Key 后在 X 发帖或回复框连按三次空格，检查预览、替换/复制和错误提示（README.md）。
