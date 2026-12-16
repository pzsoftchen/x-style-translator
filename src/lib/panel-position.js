(() => {
  "use strict";

  const DEFAULT_MARGIN = 12;
  const DEFAULT_GAP = 8;

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), Math.max(min, max));
  }

  function computePanelPosition({
    editorRect,
    panelWidth,
    panelHeight,
    viewportWidth,
    viewportHeight,
    margin = DEFAULT_MARGIN,
    gap = DEFAULT_GAP
  }) {
    if (!editorRect || !panelWidth || !panelHeight) return null;

    const maxLeft = Math.max(margin, viewportWidth - panelWidth - margin);
    const maxTop = Math.max(margin, viewportHeight - panelHeight - margin);
    const left = clamp(editorRect.left, margin, maxLeft);

    const belowTop = editorRect.bottom + gap;
    const aboveTop = editorRect.top - gap - panelHeight;

    let top;
    let placement;
    if (belowTop <= maxTop) {
      top = belowTop;
      placement = "below";
    } else if (aboveTop >= margin) {
      top = aboveTop;
      placement = "above";
    } else {
      top = clamp(belowTop, margin, maxTop);
      placement = "clamped";
    }

    return { left, top: clamp(top, margin, maxTop), placement };
  }

  globalThis.XSTPanelPosition = { computePanelPosition };
})();
