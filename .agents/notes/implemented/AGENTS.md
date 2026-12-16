# AGENTS.md — Implemented Agent Notes
<!-- dab-note-guide: .agents/notes/implemented/AGENTS.md@0.2.3 sha256=48d17c98b2acc98e714db2543139cb49c0eeb8e42a835dfcc9af1d10406dee2c -->

Implemented 记录描述已交付的决策。

- 路径、名称、默认值和机制保持与实际交付一致。
- 不要改写决策本身；需要改变决策时新建记录并使用双向交叉链接。
- 只有记录不再指导未来工作时才归档；使用 `dab notes archive <path>`，不要编辑归档文件。
