# Agent 决策记录

Agent 决策记录保存本项目长期有效的决策和提案。

## 目录与命名

每条记录位于 `{lifecycle}/{class}/YYYY-MM-DD-topic.md`。

- Lifecycle 是 `proposed`、`implemented` 或 `rejected`。
- Class 是下方封闭集合之一。
- 日期是首次提出日期。

## 生命周期

- `proposed`：正在评审、尚未交付的提案。
- `implemented`：已经交付的决策；保持事实最新。
- `rejected`：已考虑并拒绝；仅在有价值时保留。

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

Status: implemented
```

Implemented 记录需要 `## 问题`、`## 决策`、`## 曾考虑的替代方案` 和 `## 后果`。有测试或命令验证时增加 `## 验证`。Proposed 记录需要 `## 问题`、`## 提案`、`## 曾考虑的替代方案`、`## 验收标准` 和 `## 风险`。Rejected 记录需要 `## 问题`、`## 提案`、`## 曾考虑的替代方案`，并在 Status 行给出原因。

## 归档

`archived/` 是冻结的历史目录。不要编辑归档记录。Implemented 记录只要仍能指导未来工作就应保持事实最新；只有经过明确评审的归档变更才移动到 `archived/`。参见 [archived/AGENTS.md](archived/AGENTS.md)。
