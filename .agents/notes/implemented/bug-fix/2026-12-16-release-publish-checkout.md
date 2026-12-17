# Agent Note: 修复 Release publish job 缺少 git 上下文

Status: implemented

## 问题

`v0.1.0` 的 Release workflow 在 publish job 中执行 `gh release create` 时失败，报错 `fatal: not a git repository`，因为 publish job 没有 checkout 仓库，`gh` 无法识别当前仓库上下文。

## 决策

- 在 `.github/workflows/release.yml` 的独立 publish job 中增加 `actions/checkout@v7`，配置 `persist-credentials: false` 和 `fetch-depth: 1`，仅提供只读仓库上下文，不保留写凭据。
- 保持 build job `contents: read`，只有 publish job 持有 `contents: write`；publish job 不运行仓库脚本或 DAB 项目脚本。
- release artifact 仍由 build job 生成并通过 artifact 传递给 publish job。

## 曾考虑的替代方案

- 给 `gh release create` 显式传 `--repo pzsoftchen/x-style-translator` 而不 checkout：能避开 git 上下文错误，但依赖硬编码仓库名且后续 `gh` 子命令仍可能缺上下文，因此选择 checkout。
- 把 release 创建合并到 build job：会让 build job 获得 `contents: write` 权限，违反最小权限原则，因此不采用。
- 使用 `GH_REPO` 环境变量：同样是绕过方式，不如 checkout 明确且可维护。

## 后果

- publish job 需要通过 checkout 获取仓库元数据，但不持久化凭据；build 与 publish 权限继续分离。
- `v0.1.1` 和 `v0.1.2` 的 Release workflow 自动创建 GitHub Release 成功。
- `tests/governance.test.js` 校验 release workflow 中存在两处 `persist-credentials: false` 和 publish job 的 write 权限边界。

## 验证

- Release workflow `v0.1.1`（run `49808379811`）和 `v0.1.2`（run `49958036037`）build/publish 均成功。
- `npm test`、`npm run check` 和 DAB gates 通过。
