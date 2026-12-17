# Agent Note: 回帖建议中英文独立并行生成

Status: implemented

## 问题

原实现只发送一次模型请求，在同一个 JSON 数组里同时要求英文和母语候选（英文在前、母语在后）。实际使用中模型通常先写英文，再把英文逐句翻译成中文，导致“第二条有点毒”“谁信啊”等明显翻译腔；同时一种语言的理解偏差和套话也会传染给另一种语言。

## 决策

- `src/lib/replies.js` 的 `buildReplySystemPrompt(preference, language)` 改为单语言提示词：每次只生成 3 条指定语言的候选（`natural` / `concise` / `playful`），输出 JSON 的 `lang` 为 `en` 或 `native`。
- 非英文目标语言的提示词明确要求直接用该母语写作，禁止先写英文再翻译；各语言独立分析原帖、独立遵循自然语气和反套话规则。
- `src/background.js` 的 `suggestRepliesFromSettings` 在母语非英文时使用 `Promise.all` 并行发送英文和母语两个请求（每次 `maxTokens: 900`）；母语为 English 时只发送一个英文请求。
- `src/lib/replies.js` 新增 `combineReplySuggestions` 按 `Natural / Concise / Playful` 顺序交错合并中英文候选并最多保留 6 条；新增 `buildReplyOptionsFromSuggestions` 复用原有草稿 token、emoji 和长度校验。
- 任一语言候选为空时返回错误并提示重试，不展示半套候选；截断警告按请求语言分别附加。
- `src/background.js` 用 `chrome.i18n.detectLanguage` 检测原帖语言，经 `detectedLanguageMatchesNative` 按语言代码基码（如 `zh-CN`→`zh`、`pt_BR`→`pt`）与用户配置的母语比较；检测结果与配置母语一致时，向 `combineReplySuggestions` 传入 `{ nativeFirst: true }`，每个风格先展示母语候选再展示英文候选；不一致或检测不可用时保持英文在前。母语始终取设置里的 `nativeLanguage`，不固定为中文。

## 曾考虑的替代方案

- 单次请求内要求模型“先在心里用母语写，再独立写英文”：成本不变，但模型仍可能受输出顺序影响先写英文再翻译，实际效果不稳定，因此不采用。
- 串行发送两次请求：实现简单但总延迟翻倍，因此使用并行请求。
- 一次请求先返回三个回复角度，再分别请求中英文：请求数更多、编排复杂，当前 3 条候选不需要。

## 后果

- 非英文母语时每次回帖建议会产生 2 个模型请求，输入 token 和费用增加；并行执行使等待时间接近单次请求，母语为 English 时仍为 1 个请求。
- 中英文/母语版本由独立提示词生成，中文不再沿英文句子结构翻译，英文和中文各自遵守对应的自然语气规则。
- 提示词、合并和结果校验有单元测试覆盖；原有 6 条候选顺序、UI、草稿校验和换一批行为保持不变。

## 验证

- `tests/replies.test.js` 覆盖单语言提示词、3 条输出格式、`combineReplySuggestions` 按风格合并和 `buildReplyOptionsFromSuggestions` 校验。
- `tests/languages.test.js` 覆盖语言代码归一化和检测结果与配置母语匹配（含 `zh-CN`、`ja`、加权最高语言）；`tests/replies.test.js` 覆盖 `nativeFirst: true` 时母语候选在前的合并顺序。
- Chrome for Testing 模拟回帖验证：英文和中文两个请求并行发送；中文原帖 + 配置母语 `zh` 时检测命中，6 条候选按 `Natural · Chinese / Natural · English / Concise · Chinese / Concise · English / Playful · Chinese / Playful · English` 展示。
- `npm test`：77 passed，0 failed；`npm run check`、`npm run release:check` 和 `notes verify` 通过。
