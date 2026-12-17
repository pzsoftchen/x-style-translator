# Agent Note: README 默认英文并提供中文版本

Status: implemented

## 问题

仓库公开后，GitHub 首页默认展示的 README 只有中文，国际用户无法直接了解安装、配置和使用方式；需要保留现有中文文档并让英文成为默认入口。

## 决策

- 将原中文 README 移至 `README.zh.md`，新建英文 `README.md` 作为默认版本。
- 两个 README 顶部都提供语言切换链接：`English | [简体中文](README.zh.md)` 和 `[English](README.md) | 简体中文`。
- `docs/AGENTS.md` 更新文档规则：`docs/` 下项目文档继续使用中文；`README.md` 使用英文，`README.zh.md` 使用中文，两版内容保持同步。
- `tests/governance.test.js` 增加默认英文 README 与中文 README 互链测试；`docs/releasing.md` 增加发布前确认两版 README 同步的检查项。
- 两个 README 的目录树同步补充 `src/lib/languages.js`。

## 曾考虑的替代方案

- 保持只有中文 README：实现简单，但不符合公开仓库默认英文入口的需求。
- 只保留英文 README 并删除中文：会丢失现有中文用户文档，因此不采用。
- 使用 docs 站点维护双语：超出当前项目体量，维护成本更高。

## 后果

- GitHub 仓库首页默认展示英文 README，中文用户可通过顶部链接切换。
- 两版 README 需要同步更新；`docs/AGENTS.md` 仍以中文为文档写作语言，不自动生成配对记录。
- DAB 文档检查继续通过，`docs/` 与 README 的语言规则保持一致。

## 验证

- `tests/governance.test.js` 校验两个 README 存在且互相链接。
- `npm test`、`npm run check`、`dab notes verify --json` 和 `node scripts/dab-check.mjs --strict` 通过。
