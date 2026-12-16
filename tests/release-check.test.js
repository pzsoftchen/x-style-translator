import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import { checkRelease } from "../scripts/release-check.mjs";

const REQUIRED_FILES = [
  "PRIVACY.md",
  "options.html",
  "options.js",
  "options.css",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
  "src/background.js",
  "src/content.js",
  "src/content.css",
  "src/lib/composer.js",
  "src/lib/panel-position.js",
  "src/lib/prompt.js",
  "src/lib/providers.js",
  "src/lib/replies.js",
  "src/lib/validate.js"
];

function createFixture(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "xst-release-"));
  const files = {
    "manifest.json": JSON.stringify({ version: "1.2.3" }),
    "package.json": JSON.stringify({ version: "1.2.3" }),
    ...overrides.files
  };
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  for (const file of overrides.missing || []) {
    rmSync(join(root, file), { force: true });
  }
  for (const file of REQUIRED_FILES) {
    if ((overrides.missing || []).includes(file)) continue;
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    if (!files[file]) {
      writeFileSync(
        target,
        file === "PRIVACY.md"
          ? "Contact: pzsoftchen@gmail.com\n"
          : "stub\n"
      );
    }
  }
  return root;
}

test("checkRelease passes for consistent versions and required files", (t) => {
  const root = createFixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = checkRelease(root);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
  assert.equal(result.versions.manifest, "1.2.3");
});

test("checkRelease reports version mismatch and invalid versions", (t) => {
  const root = createFixture({
    files: {
      "manifest.json": JSON.stringify({ version: "1.2.3" }),
      "package.json": JSON.stringify({ version: "1.2.4" })
    }
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = checkRelease(root);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) => error.includes("version mismatch")));

  const invalidRoot = createFixture({
    files: { "manifest.json": JSON.stringify({ version: "bad" }) }
  });
  t.after(() => rmSync(invalidRoot, { recursive: true, force: true }));
  const invalid = checkRelease(invalidRoot);
  assert.ok(invalid.errors.some((error) => error.includes("manifest.json version")));
});

test("checkRelease reports placeholder privacy contact and missing files", (t) => {
  const root = createFixture({
    files: { "PRIVACY.md": "## Contact\n\n[YOUR CONTACT EMAIL]\n" },
    missing: ["src/lib/replies.js"]
  });
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = checkRelease(root);
  assert.equal(result.ok, false);
  assert.ok(
    result.errors.some((error) => error.includes("contact placeholder"))
  );
  assert.ok(
    result.errors.some((error) => error.includes("src/lib/replies.js"))
  );
});
