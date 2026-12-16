# Agent Note: 采用 MIT 开源许可

Status: implemented

## 问题

仓库准备公开并允许外部使用、修改和贡献，需要明确的开源许可，同时保证发布 zip 中包含许可声明。

## 决策

- 采用 MIT License，版权声明为 `Copyright (c) 2026 pzsoftchen`，放在根目录 `LICENSE`。
- `package.json` 声明 `"license": "MIT"`，保留 `"private": true` 防止误发布到 npm。
- `README.md` 增加许可章节链接到 `LICENSE`。
- `scripts/release-check.mjs` 校验 `LICENSE` 非空，并把 `LICENSE` 加入发布 zip 的固定文件列表。
- `.agents/gates.yaml` 把 `LICENSE` 归入文档路径，`docs/releasing.md` 同步 zip 文件说明。
- 公开仓库前检查 git 历史和工作区，未发现 API Key 或私钥。

## 曾考虑的替代方案

- Apache-2.0：提供明确专利授权但条款更长，当前小型单维护者扩展暂不需要额外复杂度。
- GPL-3.0：可以阻止闭源衍生，但会降低商业采用和部分贡献者意愿。
- MPL-2.0：文件级 copyleft 折中方案，但当前目标更偏向宽松传播和使用。

## 后果

- 他人可以使用、修改、分发和商业化本项目，但必须保留版权与许可声明。
- 发布 zip 现在包含 `LICENSE`，后续如变更许可需要同步更新发布文件和测试。
- 仓库公开后，GitHub 上的文件链接可作为公开隐私政策 URL 的候选地址。

## 验证

- `tests/governance.test.js` 校验 `package.json` 的 `license` 和 `LICENSE` 文本。
- `tests/release-check.test.js` 校验发布包包含 `LICENSE` 且 release check 要求其存在。
- `npm test`、`npm run check`、`npm run release:check` 和 strict DAB gates 通过。
