[English](README.md) | 简体中文

# X Style Translator (BYOK)

一个开源的 BYOK Chrome 扩展，专注于 X（Twitter）网页端发帖 / 回复框：

- **BYOK**：使用你自己的 OpenAI / DeepSeek / OpenRouter API Key
- 在 X 输入框里用中文（或其他语言）写内容，**快速连按三次空格**
- 扩展生成自然的英文 X 风格文案，先显示预览
- 回帖时自动读取原帖，生成可选回复（3 种风格 × 英文/母语，默认中文；有草稿按草稿意图，无草稿按原帖生成）；英文和母语候选独立并行生成，当原帖语言与配置母语一致时母语候选排在前面；会结合原帖作者和线程中可见的父帖/根帖理解上下文并保持草稿的说话人角色
- 检查后点“替换输入框”，直接替换草稿；不会自动发送
- 密钥只保存在本地 `chrome.storage.local`，不经过开发者服务器
- 扩展界面文案为英文，回帖建议支持配置母语

当前阶段只支持桌面 Chrome，只支持 X 网页端的发帖 / 回复输入框。移动端暂不在范围内。

> 本项目与 X Corp. 无关联。

## 安装（开发者模式）

1. 打开 Chrome，进入 `chrome://extensions`
2. 打开右上角“开发者模式”
3. 点击“加载已解压的扩展程序”
4. 选择本项目目录 `x-style-translator`
5. 安装后会自动打开设置页；若没有，可以点击工具栏中的扩展图标

安装或更新扩展后，刷新已经打开的 X 标签页，让新的 content script 生效。

## 配置

1. 选择服务商：OpenAI / DeepSeek / OpenRouter
2. 填写对应 API Key
   - OpenAI: <https://platform.openai.com/api-keys>
   - DeepSeek: <https://platform.deepseek.com/api_keys>
   - OpenRouter: <https://openrouter.ai/keys>
3. 确认模型名，默认值：
   - OpenAI: `gpt-4o-mini`
   - DeepSeek: `deepseek-chat`
   - OpenRouter: `openai/gpt-4o-mini`
4. 点“测试连接”，会发送一条示例文本并显示翻译结果
5. 选择母语（默认中文（简体））；回帖建议会提供英文 + 母语版本，选择 English 时只提供英文
6. 点“保存设置”
7. （可选）在“写作偏好（可选）”里填写翻译和回复建议的附加要求；留空使用默认提示词，最多 500 字符，只保存在本地

切换服务商时会清空当前 Key 输入框，避免把某个服务商的 Key 发送给另一个服务商。切换后请重新填写对应 Key 并保存。

## 使用

1. 打开 <https://x.com>，在发帖或回复输入框里输入一段中文（或其他语言）
2. 快速连按三次空格（约 0.9 秒内）
3. 输入框附近出现预览卡片，显示英文译文、字符数和可能的警告
4. 检查后点“替换输入框”，或点“复制”自行处理；需要另一种译法时点“换一批”重新生成

如果 X 编辑器不接受自动替换，扩展会尝试复制译文，并提示你手动粘贴。

在回帖输入框里也可以用同样的三连空格：扩展会读取当前原帖并给出可选回复（3 种风格，每种风格提供英文和母语两个版本，默认中文；母语选择 English 时只提供英文版本）。输入框里有草稿时按草稿意图生成多个版本；草稿为空时直接根据原帖生成。点击“使用”才会替换输入框，不会自动发送；可以点“换一批”重新生成。

## 已实现的安全与质量细节

- API Key 只存 `chrome.storage.local`，不写入同步存储，不打印到日志，也不发送到开发者服务器
- 请求由 MV3 service worker 直接发送给所选模型服务商
- 回帖建议只从当前页面读取原帖文本，并与草稿一起仅发送给所选模型服务商，不发送到开发者服务器
- 保留 `@用户名`、`#标签`、URL、数字和 emoji；如果译文疑似丢失这些内容，会显示警告
- 译文超过 X 普通账号 280 字符限制时给出警告
- 模型输出会被清洗（去掉代码围栏、常见的“Translation:”前缀）
- 写作偏好只保存在 `chrome.storage.local`，作为附加要求追加到内置提示词，不改变输出格式和核心保留规则
- 不会自动发送推文，也不会修改输入框以外的地方
- 权限最小化：只申请 X 站点、三个模型服务商域名和 `storage`

## 已知限制

- 只匹配 X 网页端的发帖/回复输入框（新版 `[data-composer]` 内的 `<textarea>` 和旧版 `tweetTextarea_*` contenteditable）；搜索框、私信、邮件等不支持
- 回帖建议依赖当前页面 DOM 读取原帖（`article` 或回复弹窗内的 `tweetText` / `div[dir="auto"].whitespace-pre-wrap`）；读不到原帖时会保留翻译流程或提示未找到原帖
- X 的 DOM 随时可能变化；如果触发失效，需要更新选择器
- 预览打开期间，如果输入框内容被改动，译文会被丢弃，避免覆盖新内容
- 模型默认名可能随服务商调整；如果报模型不存在，请在设置里改成账号可用的模型
- API Key 存在本地存储中，不是加密保险库；能访问该浏览器用户配置的人理论上可以读取，请使用受限 Key
- 不是所有模型都严格遵守“保留 @、链接”等规则；以预览中的警告为准
- 目前没有后端、账号或订阅，是纯 BYOK 版本

## 开发与测试

需要 Node.js 24.9+（测试和 DAB 门禁使用）。扩展本身无构建步骤。

```bash
npm test
npm run check
npm run release:check
```

目录结构：

```text
x-style-translator/
├── manifest.json          # MV3 清单
├── options.html/css/js    # 设置页
├── src/
│   ├── background.js      # service worker：读取 Key、调用模型、校验结果
│   ├── content.js         # X 页面：三连空格、预览、替换输入框
│   ├── content.css        # 预览卡片样式
│   └── lib/
│       ├── composer.js    # X 输入框识别、读取与替换
│       ├── languages.js   # 母语列表与查找
│       ├── panel-position.js # 预览卡片跟随输入框定位
│       ├── prompt.js      # X 风格提示词与输出清洗
│       ├── providers.js   # BYOK 服务商配置与请求构造
│       ├── replies.js     # 回帖建议提示词与结果解析
│       └── validate.js    # 保留项与长度检查
├── tests/                 # Node 单元测试
└── icons/
```

## 为后续 Freemium 做的准备

当前代码里已经把“翻译来源”收在 `src/lib/providers.js` 和 `src/background.js`：

- 第一阶段：BYOK，扩展直接调用模型服务商
- 第二阶段：在 background 里增加 `HostedProvider`，调用你的 `/v1/translate`
- 第三阶段：加账号、额度、订阅；BYOK 仍然保留，取消订阅后可回退到用户自己的 Key

为兼容后续，建议保持：

- `style` 使用稳定 ID（目前固定在系统提示词中），不要让 UI 直接拼 prompt
- 响应里保留 `provider`、`model`、`warnings`、`charCount`，后续可加 `quota`
- 无论 BYOK 还是托管，都只由 service worker 负责模型请求
- 托管后 API Key 只在服务端，扩展不再接触自己的模型 Key

## 隐私

查看 [PRIVACY.md](PRIVACY.md)。当前 BYOK 版本中，开发者不接收用户输入文本；文本由扩展直接发送给用户选择的模型服务商。

## 发布

发布前检查、版本号、tag、GitHub Release 和 Chrome Web Store 上传步骤见 [docs/releasing.md](docs/releasing.md)。

## 许可

本项目采用 [MIT License](LICENSE)。
