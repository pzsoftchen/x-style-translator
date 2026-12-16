import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function loadPanelPosition() {
  const source = readFileSync(
    new URL("../src/lib/panel-position.js", import.meta.url),
    "utf8"
  );
  const context = {};
  context.globalThis = context;
  vm.runInNewContext(source, context);
  return context.XSTPanelPosition;
}

const base = {
  panelWidth: 380,
  panelHeight: 200,
  viewportWidth: 1200,
  viewportHeight: 800,
  margin: 12,
  gap: 8
};

test("places the panel below the composer when there is room", () => {
  const result = loadPanelPosition().computePanelPosition({
    ...base,
    editorRect: { left: 100, top: 100, right: 500, bottom: 200 }
  });
  assert.deepEqual({ ...result }, { left: 100, top: 208, placement: "below" });
});

test("places the panel above the composer when below does not fit", () => {
  const result = loadPanelPosition().computePanelPosition({
    ...base,
    viewportHeight: 800,
    panelHeight: 200,
    editorRect: { left: 100, top: 500, right: 500, bottom: 600 }
  });
  assert.deepEqual({ ...result }, { left: 100, top: 292, placement: "above" });
});

test("clamps the panel horizontally inside the viewport", () => {
  const result = loadPanelPosition().computePanelPosition({
    ...base,
    editorRect: { left: 1000, top: 100, right: 1100, bottom: 200 }
  });
  assert.equal(result.left, 808);
  assert.equal(result.placement, "below");

  const leftEdge = loadPanelPosition().computePanelPosition({
    ...base,
    editorRect: { left: -50, top: 100, right: 300, bottom: 200 }
  });
  assert.equal(leftEdge.left, 12);
});

test("clamps the panel vertically when neither side has room", () => {
  const result = loadPanelPosition().computePanelPosition({
    ...base,
    panelHeight: 700,
    editorRect: { left: 100, top: 100, right: 500, bottom: 150 }
  });
  assert.equal(result.top, 88);
  assert.equal(result.placement, "clamped");
});

test("returns null when the anchor or panel size is unavailable", () => {
  assert.equal(
    loadPanelPosition().computePanelPosition({ ...base, editorRect: null }),
    null
  );
  assert.equal(
    loadPanelPosition().computePanelPosition({
      ...base,
      editorRect: { left: 100, top: 100, right: 500, bottom: 200 },
      panelWidth: 0
    }),
    null
  );
});
