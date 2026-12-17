# AGENTS.md — Agent 决策记录
<!-- dab-note-guide: .agents/notes/AGENTS.md@0.2.4 sha256=7671381751db8823f9fb319d8c2b55e69d405232ab1c9abd5e32205b363b4c2a -->

Agent 决策记录保存长期有效的决策和提案。遵循 [README.md](README.md)。

- 新活跃记录放在 `{lifecycle}/{class}/YYYY-MM-DD-topic.md`。
- 使用 README 中的头部块、生命周期状态和必需章节。
- 从 README 的封闭类别集合中选择一个 class；已有记录拥有该决策时更新已有记录。
- 取代决策时使用 `Supersedes` / `Superseded by` metadata 并保持双向链接。
- 记录与对应的代码或流程变更在同一次提交中更新。
- `implemented/` 记录保持与已交付事实一致；`archived/` 是冻结的归档目录，不要编辑。
- 使用 `dab notes archive <path>` 冻结 implemented 记录；交付前运行 `dab notes verify` 和 `dab detect --strict`。
