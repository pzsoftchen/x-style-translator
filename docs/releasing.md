# 发布流程

本流程用于发布 x-style-translator 的 Chrome 扩展版本。扩展没有构建步骤，发布产物是从仓库根目录打包的 zip。

## 发布前检查

1. 确认 `main` 已同步且工作区干净：

   ```bash
   git switch main
   git pull --ff-only
   git status
   ```

2. 运行项目检查：

   ```bash
   npm test
   npm run check
   npm run release:check
   npx --yes @saydone/dab@0.2.4 notes verify --json
   node scripts/dab-check.mjs --strict
   ```

3. 在 Chrome 开发者模式重新加载扩展并刷新 X 页面，完成手工冒烟：

   - 发帖框输入中文或其他语言，三连空格出现英文译文，替换、复制和换一批正常。
   - 回帖弹窗输入草稿和空草稿都能触发回复建议，风格/语言标签（如 Natural · English、Natural · Japanese）、换一批和使用按钮正常；原帖语言与配置母语一致时母语候选排前，否则英文候选排前。
   - 设置页英文界面正常，保存和测试连接正常，切换母语和写作偏好后重新打开页面仍然存在。
   - 扩展管理页和工具栏图标显示正常，`icons/icon16.png`、`icon32.png`、`icon48.png`、`icon128.png` 尺寸和显示效果正常。
   - 全程不会自动发送推文或回复。

4. 确认 `PRIVACY.md` 的联系方式和数据说明与当前行为一致，权限与 `manifest.json` 一致。
5. 确认 `README.md` 与 `README.zh.md` 内容同步，并包含本轮功能说明。
6. 在 release PR 中同步更新 `store/` 上架材料到当前版本：`store/README.md` 的上传包路径/Release 链接、`store/listing.md` 的版本号和 What's new、`store/privacy-practices.md` 的版本号；有 UI/图标变化时同步更新截图和 promo tile。`npm test` 会校验 store 材料版本与 `manifest.json` 一致，CI 会拦截遗漏的 release PR。

## 版本号

- `manifest.json` 和 `package.json` 的 `version` 保持一致，使用 `X.Y.Z` 格式；三段均为无前导零的非负整数，每段范围 0–65535。
- 版本号变更通过 PR 合入 `main`；由于版本文件在 change 门禁中归为代码路径，PR 需同时包含相关测试或文档更新。
- 使用 `npm run release:check` 验证版本一致性、隐私政策联系方式、manifest 引用文件和必需运行文件。
- 数据实践、权限或隐私政策内容变化时，同步更新 `PRIVACY.md` 的 `Last updated`。

## 打 tag 与 GitHub Release

```bash
git switch main
git pull --ff-only
npm run release:check
git tag -a vX.Y.Z -m "vX.Y.Z"
git push origin vX.Y.Z
```

推送 `v*` tag 后，`.github/workflows/release.yml` 会：

- 运行 DAB normalize、`npx --yes @saydone/dab@0.2.4 notes verify --json`、`node scripts/dab-check.mjs --strict` 和 `npm run release:check`。
- 校验 tag 名称 `vX.Y.Z` 与 `manifest.json` 的 `version` 一致。
- 通过 `node scripts/release-check.mjs --package` 按固定文件列表打包 `x-style-translator-vX.Y.Z.zip`（`manifest.json`、`icons/`、`src/`、`options.html`、`options.css`、`options.js`、`PRIVACY.md`、`LICENSE` 的必需文件）。
- 上传 GitHub Actions artifact，并由独立 publish job 用 `gh release create` 创建 GitHub Release；publish job 只执行不持久化凭据的 checkout 以提供仓库上下文，不运行仓库脚本。

等待 workflow 成功后，检查 GitHub Release 中的 zip 附件。

## Chrome Web Store 上传

- 从 GitHub Release 下载 zip，或本地使用相同文件列表打包：

  ```bash
  node scripts/release-check.mjs --package
  ```

- 打开 Chrome Web Store Developer Dashboard，上传新版本 zip，填写商店资料、权限说明和隐私政策链接，提交审核。
- 上传的 zip 必须来自当前 tag 对应的 GitHub Release，确认商店图标和截图与扩展内最新图标一致。
- Chrome Web Store 发布凭据不放入 CI，上传保持手动。
- 提交时提供 `PRIVACY.md` 的公开可访问链接（当前可用：`https://github.com/pzsoftchen/x-style-translator/blob/main/PRIVACY.md`），并确认单一用途、`storage` 权限、X 站点和三家模型服务商域名权限的说明与 `manifest.json`、`PRIVACY.md` 一致。

## 发布后

- 从 Chrome Web Store 安装线上版本，确认版本号、设置保存、发帖和回帖流程正常。
- 确认 GitHub Release 的 tag、zip 附件和 Release Notes 与本次版本一致。
- 发布后不要修改已推送的 tag 或替换已上传的 zip。

## 回滚与 hotfix

- 不移动或复用已发布 tag；修复合并到 `main` 后提升 patch 版本并打新 tag。
- 严重问题在 Chrome Web Store 后台暂停或回滚版本，必要时再发布新的 hotfix 版本。
