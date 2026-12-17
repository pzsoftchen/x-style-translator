# Agent Note: 加强 DAB 工作流与 CI 校验

Status: implemented

## 问题

DAB 升级到 0.2.3 后，项目虽然通过了自动门禁，但近期变更没有持续遵循完整工作流：改动前不总是运行 `dab detect --json`，部分功能缺少 Agent Note，`notes verify` 只靠人工执行且未进入 CI，交付前 review 也不固定；同时项目从 DAB 0.2.3 升级到 0.2.4。

## 决策

- 将 DAB 项目版本和所有受管 skills、notes 指南、gate runner/snapshot 升级到 `0.2.4`，并同步更新 `.github/workflows/dab.yml` 和 `release.yml` 的 DAB pin。
- 更新 `AGENTS.md` Commands 增加 `npm run release:check`；Working agreement 明确改动前运行 pinned `dab detect --json`、非平凡功能先写失败测试、交付前运行 strict gates 与 `notes verify --json`、同变更记录 Agent Note、非平凡改动前请求 review。
- 在两个 CI workflow 中增加 `npx --yes @saydone/dab@0.2.4 notes verify --json` 步骤，并用 governance 测试校验 pin 与 notes verify 步骤。
- 补齐近期缺失的 Agent Notes（译文换一批、英文 UI、双语 README、Release publish job 修复），并更新旧 note 中的中文 UI 标签为当前英文标签。
- 更新 `docs/releasing.md` 的发布前检查命令、手工冒烟覆盖（英文界面、母语标签、换一批）和公开隐私政策链接。
- 保持 `.agents/gates.yaml` 的 change 检查为 `tests` 与 `docs`，不强制每个代码改动都写 note；Agent Note 的触发由 `AGENTS.md` 工作约定和 review 判断。

## 曾考虑的替代方案

- 在 change gate 强制 `notes` 检查：会让发布版本号、机械 UI 文案等小改动也强制新增 note，产生低价值记录，暂不采用。
- 只在 `AGENTS.md` 增加文字约定而不改 CI：无法防止 notes 格式/归档 manifest 被破坏，因此加入 `notes verify` CI 步骤。
- 在 DAB 0.2.4 升级 PR 中不补历史 Agent Notes：会留下过程记录缺口，因此本次一并补齐并在同分支提交。

## 后果

- 后续每个 PR 和 Release 构建都会校验 Agent Notes；DAB 升级时需要同步更新工作流、`AGENTS.md`、`docs/releasing.md` 和 governance 测试中的版本 pin。
- 项目工作约定比自动门禁更完整，交付前 checklist 固定为测试、语法检查、strict gates、notes verify 和发布检查。
- 本次变更同时包含 DAB 升级、CI/文档/测试和 Agent Notes，change gate 可满足 tests/docs 要求并通过严格门禁。

## 验证

- `npx --yes @saydone/dab@0.2.4 detect --strict`：21/21（100%）。
- `npx --yes @saydone/dab@0.2.4 notes verify --json`：通过。
- `npm test`、`npm run check`、`npm run release:check` 和 `node scripts/dab-check.mjs --strict` 通过。
