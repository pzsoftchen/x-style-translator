# Agent Note: 扩展发布流程

Status: implemented

## 问题

仓库没有发布文档、版本一致性检查或 GitHub Release 产物流程，发布 Chrome 扩展时需要人工记住检查项和打包文件范围。

## 决策

- 新增 `docs/releasing.md`，记录发布前检查、版本号规则、tag/GitHub Release、Chrome Web Store 手动上传、发布后检查和 hotfix 规则。
- 新增 `scripts/release-check.mjs` 和 `npm run release:check`，校验 `manifest.json` 与 `package.json` 版本一致、manifest 引用文件、隐私政策联系方式和必需运行文件；`node scripts/release-check.mjs --package` 按显式文件列表打包并验证 zip 内容。
- 新增 `.github/workflows/release.yml`，在推送 `v*` tag 时运行 DAB normalize、strict gates、`npm run release:check`，校验 tag 与版本一致，打包运行时文件 zip，上传 artifact 并创建 GitHub Release；构建 job 只读仓库，checkout 不持久化凭据，发布 job 单独授予 `contents: write`。
- Chrome Web Store 上传保持手动，不在 CI 中存放 Google OAuth 或发布凭据。
- `docs/AGENTS.md` 和 `README.md` 链接发布流程文档。

## 曾考虑的替代方案

- 只写手工发布清单：无法自动校验版本一致性和打包产物，容易出现遗漏。
- 在 CI 中自动上传 Chrome Web Store：需要长期维护 Google OAuth 凭据和商店 API 配置，当前 MVP 阶段不采用。
- 在 CI 中打包整个仓库：会把测试、文档和 Agent 配置带入扩展 zip，因此只打包 `manifest.json`、`icons/`、`src/`、`options.*` 和 `PRIVACY.md`。

## 后果

- 推送 `v*` tag 会自动运行发布检查并生成 GitHub Release 资产。
- 发布版本必须保持 `manifest.json` 与 `package.json` 版本一致，且 tag 必须为 `vX.Y.Z`。
- Chrome Web Store 发布仍需要人工在 Developer Dashboard 上传 zip 并提交审核。
- 新增运行文件时只需要同步更新 `scripts/release-check.mjs` 的必需文件列表；打包脚本和 `docs/releasing.md` 使用同一列表。

## 验证

- `tests/release-check.test.js` 覆盖版本一致、版本不一致/非法版本、隐私占位符和缺失文件。
- `tests/governance.test.js` 覆盖 release workflow 的 tag 触发、strict gate、release check 和 GitHub Release 步骤。
- `npm test`、`npm run check`、`npm run release:check`、`npx --yes @saydone/dab@0.2.4 detect --strict` 和 `node scripts/dab-check.mjs --strict` 通过。
