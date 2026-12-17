# Agent 决策记录
<!-- dab-note-guide: .agents/notes/README.md@0.2.4 sha256=7eaf2b29ef5418fdb2e07075374beb9d49e9f2579fcbb51f7f7797499cdf658f -->

Agent 决策记录保存本项目长期有效的决策和提案。

## 目录与命名

每条活跃记录位于 `{lifecycle}/{class}/YYYY-MM-DD-topic.md`。

- Lifecycle 是 `proposed`、`implemented` 或 `rejected`。
- Class 是下方封闭集合之一。
- 日期是首次提出日期。
- 归档记录位于 `archived/{class}/YYYY-MM-DD-topic.md`。

## 生命周期

- `proposed`：正在评审、尚未交付的提案。
- `implemented`：已经交付的决策；保持事实最新。
- `rejected`：已考虑并拒绝；仅在有价值时保留。
- `archived`：冻结的历史快照；不要编辑、移动或删除。

## 分类

| 类别 | 覆盖 |
|---|---|
| `feature` | 新的用户或 Agent 可见能力。 |
| `bug-fix` | 缺陷或缺口修复。 |
| `simplification` | 在不增加能力的前提下减少表面。 |
| `architecture` | 已交付源码的结构。 |
| `process` | 围绕代码的工具、策略或工作流。 |
| `testing` | 测试基础设施和策略。 |

## 文件格式

每条活跃记录以以下内容开头：

```markdown
# Agent Note: <title>

Status: <proposed|implemented|rejected>
```

可选 metadata 行可跟在 `Status:` 之后、下一个空行之前：

```markdown
Supersedes: [<title>](<relative markdown link>)
Superseded by: [<title>](<relative markdown link>)
```

Implemented 记录需要 `## 问题`、`## 决策`、`## 曾考虑的替代方案` 和 `## 后果`。有测试或命令验证时增加 `## 验证`。Proposed 记录需要 `## 问题`、`## 提案`、`## 曾考虑的替代方案`、`## 验收标准` 和 `## 风险`。Rejected 记录需要 `## 问题`、`## 提案`、`## 曾考虑的替代方案`，并在 Status 行给出原因。

## Supersession

取代旧记录的新记录声明 `Supersedes: [<title>](<relative note link>)`，旧记录声明 `Superseded by: [<title>](<relative note link>)`。两个链接必须互相指向，并在旧记录归档前建立。

## 归档

`archived/` 是冻结目录，由 `archived/manifest.json` 保护（记录每个归档 note 产物的 SHA-256）。不要编辑、移动或删除归档记录。使用 `dab notes archive <path>` 通过受控流程归档 implemented 记录；`dab notes verify` 校验活跃和归档记录。参见 [archived/AGENTS.md](archived/AGENTS.md)。
