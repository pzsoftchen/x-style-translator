# Agent Note: 扩展界面文案改为英文

Status: implemented

## 问题

扩展原界面、错误提示和回帖风格标签使用中文，非中文母语用户和公开仓库用户无法直接理解界面；母语配置也需要英文语言名称。

## 决策

- `options.html` / `options.js` 使用 `lang="en"`，设置页标题、字段、提示、按钮、状态和测试示例文本改为英文；`manifest.json` 的 action title 改为英文。
- `src/content.js` 面板标题、加载状态、按钮（`Regenerate`、`Copy`、`Replace`、`Use`、`Close`、`Open settings`）、toast 和错误标题改为英文。
- `src/background.js` 与 `src/lib/validate.js` 的所有错误消息和校验警告改为英文；字符数显示使用 `chars`。
- `src/lib/replies.js` 风格标签改为 `Natural / Concise / Playful`，默认标签为 `Reply`，语言标签改为 `English` 和母语的英文显示名；解析器保留对旧中文标签和常见中文前缀的兼容判断。
- `src/lib/languages.js` 的 `NATIVE_LANGUAGES` 使用英文 `label` / `displayLabel`，`promptName` 继续用于英文提示词。
- `docs/architecture.md` 记录“扩展界面文案使用英文”的架构事实；项目文档本身按 `docs/AGENTS.md` 规则保持中文。

## 曾考虑的替代方案

- 引入完整 i18n 资源文件并按浏览器语言切换：当前维护成本高于收益，暂不采用。
- 只翻译设置页，保留面板和错误提示中文：体验不一致，非中文用户仍会遇到中文错误，因此不采用。
- 只保留英文模型输出前缀清洗：会降低对历史模型输出的兼容性，因此保留解析兼容逻辑。

## 后果

- 扩展所有用户可见运行时文案统一为英文，母语选择项使用英文语言名。
- 现有测试中的中文标签和警告断言同步改为英文。
- 后续新增 UI 文案需遵守英文界面约束，并同步更新 `docs/architecture.md`。

## 验证

- `tests/replies.test.js`、`tests/languages.test.js`、`tests/validate.test.js` 覆盖英文标签和警告。
- Chrome for Testing 模拟翻译面板显示 `X Style English`、`View original`、`Regenerate`、`Copy`、`Replace`。
- `npm test`、`npm run check` 和 `npm run release:check` 通过。
