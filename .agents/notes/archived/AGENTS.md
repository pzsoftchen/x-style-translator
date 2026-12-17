# AGENTS.md — Archived Agent Notes
<!-- dab-note-guide: .agents/notes/archived/AGENTS.md@0.2.4 sha256=fc023faf31bd17d33abe88691b73742d277f4dbc47c3578504a55e99e87acbbb -->

`archived/` 保存冻结的历史快照，不是当前事实的权威来源。

- 不要编辑、移动或删除归档记录；`archived/manifest.json` 记录它们的 SHA-256 hash。
- 新决策和新事实写入活跃的 `implemented/`、`proposed/` 或 `rejected/` 记录。
- 只能通过 `dab notes archive <path>` 移动记录；`dab notes verify` 和 `dab detect --strict` 校验归档完整性。
