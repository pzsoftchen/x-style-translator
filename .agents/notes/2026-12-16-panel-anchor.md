# 预览面板跟随输入框定位

- 状态：implemented
- 日期：2026-12-16

## Context

译文预览卡片原先固定在视口右下角。X 的发帖和回复输入框可能在页面顶部、时间线中部或弹窗中，触发后用户需要把视线移到右下角才能检查译文。

## Decision

触发翻译时以当前 composer 容器（`[data-composer]` 或旧版 `tweetTextarea_*` 外层）作为锚点，计算面板的 fixed 位置：

- 默认放在输入框下方，间距 8px。
- 下方空间不足时放到输入框上方。
- 水平方向与输入框左对齐，并与视口边缘保持至少 12px 边距。
- loading、结果和错误状态切换时重新计算位置；面板打开期间监听页面滚动和窗口缩放并重新定位。
- 输入框断开或拿不到尺寸时回退到原来的右下角定位。
- toast 保持在右下角，不跟随输入框移动。

定位计算集中在 `src/lib/panel-position.js` 的纯函数 `computePanelPosition`，DOM 读取和样式写入在 `src/content.js` 的 `positionPanel`。

## Alternatives

- 保持固定右下角：实现最简单，但远离触发位置；本次需求明确要求靠近使用位置，因此不采用。
- 始终放在输入框上方：实现简单，但页面顶部空间不足时会遮挡上方内容；改为下方优先、上方兜底。
- toast 也跟随输入框：需要额外锚定和清理逻辑，toast 是复制/替换后的全局反馈，保留右下角更稳定。

## Consequences

- 预览面板不再固定右下角，需要额外维护锚点元素和定位状态。
- 面板为 `position: fixed`，默认样式仍保留右下角作为无锚点时的回退。
- 滚动和缩放只影响打开中的面板，隐藏时不运行定位。
- 输入框 DOM 被替换或移除时自动回退，不抛出异常。

## Verification

- `tests/panel-position.test.js` 覆盖下方放置、上方兜底、水平/垂直夹取和无尺寸回退。
- `npm test`、`npm run check`、`npx --yes @saydone/dab@0.2.1 detect --strict` 和 `node scripts/dab-check.mjs --strict` 通过。
- Chrome for Testing 模拟 X composer：composer `left=117, bottom=234` 时面板位于 `left=117, top=242`（下方 8px）。
