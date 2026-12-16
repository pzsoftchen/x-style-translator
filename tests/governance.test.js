import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const workflow = readFileSync(
  new URL("../.github/workflows/dab.yml", import.meta.url),
  "utf8"
);
const gateSnapshot = JSON.parse(
  readFileSync(new URL("../scripts/dab-gates.json", import.meta.url), "utf8")
);

test("CI uses the DAB version pinned by the gate snapshot", () => {
  const pinned = gateSnapshot.generated.dabVersion;
  assert.match(
    workflow,
    new RegExp(`@saydone/dab@${pinned.replaceAll(".", "\\.")} normalize`)
  );
});

test("CI normalizes DAB projection before running strict gates", () => {
  const normalizeIndex = workflow.indexOf("normalize");
  const gateIndex = workflow.indexOf("node scripts/dab-check.mjs --strict");
  assert.notEqual(normalizeIndex, -1);
  assert.notEqual(gateIndex, -1);
  assert.ok(normalizeIndex < gateIndex);
});

test("CI checks that normalize did not change tracked files", () => {
  assert.match(workflow, /git diff --exit-code/);
});

test("gate snapshot requires npm run check as the lint command", () => {
  assert.deepEqual(gateSnapshot.gates.code.commands.lint, {
    command: "npm run check",
    mode: "required"
  });
});

test("gate snapshot classifies PRIVACY.md as documentation", () => {
  assert.ok(gateSnapshot.gates.change.paths.docs.includes("PRIVACY.md"));
});

test("gate snapshot classifies project source as code", () => {
  for (const pattern of [
    "src/**",
    "manifest.json",
    "package.json",
    "options.js",
    "options.html",
    "options.css",
    "icons/**"
  ]) {
    assert.ok(gateSnapshot.gates.change.paths.code.includes(pattern));
  }
});
