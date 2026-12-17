# Chrome Web Store 上架准备（v0.1.4）

本目录存放 Chrome Web Store 上架所需的可复制文案和图片素材，不会被打包进扩展 zip。

## 上传包

- 已下载到本地：`~/Downloads/x-style-translator-v0.1.4.zip`
- 原始来源：[GitHub Release v0.1.4](https://github.com/pzsoftchen/x-style-translator/releases/tag/v0.1.4)
- 校验：zip 内 `icons/icon128.png` 与仓库当前图标一致，包含 `LICENSE` 与 `PRIVACY.md`；sha256 `59b7b91d84bf463aba4527914547e74e38d5cb9b711ed3bc95303686f3cf9560`

不要上传仓库源码压缩包，也不要修改已发布的 `v0.1.4` tag 或 zip。

## 文件清单

- `listing.md` — Store listing 字段、详细描述、What's new、URL 等可直接复制的英文文案
- `privacy-practices.md` — Privacy practices 表单的 Single purpose、权限说明、远程代码和数据使用答案
- `screenshots/01-settings.png` — 1280×800，设置页
- `screenshots/02-translation-preview.png` — 1280×800，发帖翻译预览
- `screenshots/03-reply-suggestions.png` — 1280×800，回帖建议面板
- `promo/small-promo-440x280.png` — 440×280，Small promo tile

截图使用演示页面和示例文本，不包含真实 X 账号、私人帖子或真实 API Key。

## 发布流程中的维护

- 每次发布在 release PR 中同步更新本目录：`store/README.md` 的上传包路径/Release 链接、`store/listing.md` 的版本号和 What's new、`store/privacy-practices.md` 的版本号，以及有 UI/图标变化时的截图和 promo tile。
- `npm test` 中的 governance 测试会校验 store 材料中的版本号与 `manifest.json` 一致，CI 会拦截忘记更新的 release PR。
- Chrome Web Store 上传仍需手动完成，因为需要开发者账号凭据和人工审核。

## 上传步骤

1. 注册 Chrome Web Store Developer Dashboard 账号，完成邮箱/两步验证并支付一次性注册费。
2. 点击 **Add new item**，上传 `~/Downloads/x-style-translator-v0.1.4.zip`。
3. 按 `listing.md` 填写 Store listing 字段和详细描述。
4. 按 `privacy-practices.md` 填写 Privacy practices 表单。
5. 上传截图和 Small promo tile，确认扩展图标使用包内 `icons/icon128.png`。
6. 保存 Draft，建议先以 Unlisted/测试状态安装验证，再提交审核；审核通过后检查商店页面、隐私政策链接和安装后的版本号。

## 提交前自测

- 设置页：Provider、Model、Native language、Writing preferences 可保存；Test connection 正常。
- 发帖翻译：三连空格出现英文预览，Regenerate / Copy / Replace 正常。
- 回帖建议：有草稿和无草稿都能触发，Natural · English / Natural · Japanese 等标签正常，Use 替换输入框。
- 确认不会自动发送推文或回复。
- 确认隐私政策 URL 可公开访问：<https://github.com/pzsoftchen/x-style-translator/blob/main/PRIVACY.md>
