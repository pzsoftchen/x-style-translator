# 文档规范

本目录存放 x-style-translator 的项目文档。`docs/AGENTS.md` 是文档标准：编写、调整或审阅文档前先读它。

## 文档结构

- [AGENTS.md](../AGENTS.md) — 仓库级 agent 规则和入口。
- `docs/AGENTS.md` — 本指南：文档层级、放置规则和写作规则。
- [architecture](architecture.md) — 架构事实和边界。
- [.agents/notes/README.md](../.agents/notes/README.md) — 决策记录和可长期保留的结论，位于 `.agents/notes/{lifecycle}/{class}/`。
- [releasing](releasing.md) — 版本发布流程 cookbook。
- Cookbook 与 postmortem — 项目需要时放到 `docs/` 下，并从这里链接。

## 放置规则

- 每个事实只有一个 home；细节由 owner 文档维护，其他文档只链接。
- 架构事实放在架构文档中，不写进本指南或根 `AGENTS.md`。
- 决策放在 `.agents/notes/{lifecycle}/{class}/`，包含背景、备选方案、后果和验证方式；遵循 [notes 指南](../.agents/notes/README.md)。
- 操作流程放在 cookbook；事故复盘放在 postmortem。
- 根 `AGENTS.md` 只放 agent 规则，不放项目文档细节。
- README.md 是英文默认版本，README.zh.md 是中文版本，存放面向用户的安装、配置、使用和已知限制；docs/ 不重复这些步骤。
- PRIVACY.md 存放面向 Chrome Web Store 的英文隐私政策与权限说明。
- 权限、命令和路径描述以 `manifest.json`、`package.json` 和源码为准。

## 写作规则

- 描述当前状态，不叙述历史、计划中的工作或实现进度。
- 一段一行，保证 diff 可审阅。
- 使用指向真实存在文件的相对链接，不链接不存在的示例。
- 保持标题、列表、表格、代码块和行内代码结构稳定。
- docs/ 下的项目文档使用中文写作，不生成翻译或配对记录；README.md 使用英文，README.zh.md 使用中文，两版内容保持同步。
- PRIVACY.md 保持英文，并如实列出扩展权限与数据处理方式。

## Slop 清单

完成前删除这些内容：

- 从其他文档重复抄来的规则，而不是链接。
- 历史叙述和 changelog 式文字。
- 实现状态标注，例如“正在开发中”。
- 手抄的目录树或文件清单。
- 推理过程和猜测。
- 段落墙和重复结论。
- 强调膨胀：没有增加含义的加粗和感叹号。
- 把 README.md / README.zh.md 中“Preparing for future Freemium / 为后续 Freemium 做的准备”的规划写成已实现能力。

## 验证

- 运行 `dab detect` 检查缺失文档、损坏链接和 TODO 标记。
- 合并前运行项目的文档门禁。
- 项目没有单独的文档命令；文档检查由 `node scripts/dab-check.mjs --strict` 的 source 门禁覆盖。
- 使用 `dab-doc-writing` skill 进行写作、重构和审阅。
- 使用 `dab-architecture-writing` skill 用证据填写架构骨架。
- 使用 `dab-agents-writing` skill 初始化根 `AGENTS.md` 的项目事实和真实命令。
- 使用 `dab-decision-notes` skill 编写 lifecycle/class Agent Notes。
- 交付评审前补齐所有项目特定的 TODO。
