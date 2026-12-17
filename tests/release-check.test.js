import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

import {
  PACKAGE_FILES,
  checkRelease,
  isValidVersion,
  packageExtension
} from "../scripts/release-check.mjs";

const REQUIRED_FILES = [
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
  "src/lib/languages.js",
  "src/lib/panel-position.js",
  "src/lib/prompt.js",
  "src/lib/providers.js",
  "src/lib/replies.js",
  "src/lib/validate.js"
];

const PRIVACY = "# Privacy Policy\n\n## Contact\n\npzsoftchen@gmail.com\n";
const LICENSE = "MIT License\n\nCopyright (c) 2026 pzsoftchen\n";

function manifestWith(version = "1.2.3") {
  return JSON.stringify({
    manifest_version: 3,
    name: "Test Extension",
    version,
    background: { service_worker: "src/background.js", type: "module" },
    content_scripts: [
      {
        matches: ["https://x.com/*"],
        js: ["src/content.js"],
        css: ["src/content.css"]
      }
    ],
    options_ui: { page: "options.html" },
    icons: {
      16: "icons/icon16.png",
      32: "icons/icon32.png",
      48: "icons/icon48.png",
      128: "icons/icon128.png"
    }
  });
}

function createFixture(overrides = {}) {
  const root = mkdtempSync(join(tmpdir(), "xst-release-"));
  const files = {
    "manifest.json": manifestWith(),
    "package.json": JSON.stringify({ version: "1.2.3" }),
    "PRIVACY.md": PRIVACY,
    LICENSE,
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
    if (Object.prototype.hasOwnProperty.call(files, file)) continue;
    const target = join(root, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, "stub\n");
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

test("checkRelease rejects invalid versions and mismatches", (t) => {
  for (const version of ["1.70000.0", "01.2.3", "1.2.3.4", "bad"]) {
    const root = createFixture({
      files: {
        "manifest.json": manifestWith(version),
        "package.json": JSON.stringify({ version })
      }
    });
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const result = checkRelease(root);
    assert.equal(result.ok, false, version);
  }
  assert.equal(isValidVersion("0.1.0"), true);
  assert.equal(isValidVersion("65535.0.65535"), true);
  assert.equal(isValidVersion("65536.0.0"), false);

  const mismatchRoot = createFixture({
    files: {
      "manifest.json": manifestWith("1.2.3"),
      "package.json": JSON.stringify({ version: "1.2.4" })
    }
  });
  t.after(() => rmSync(mismatchRoot, { recursive: true, force: true }));
  const mismatch = checkRelease(mismatchRoot);
  assert.ok(mismatch.errors.some((error) => error.includes("version mismatch")));
});

test("checkRelease reports privacy contact and empty file problems", (t) => {
  const placeholderRoot = createFixture({
    files: { "PRIVACY.md": "## Contact\n\n[YOUR CONTACT EMAIL]\n" }
  });
  t.after(() => rmSync(placeholderRoot, { recursive: true, force: true }));
  const placeholder = checkRelease(placeholderRoot);
  assert.ok(
    placeholder.errors.some((error) => error.includes("contact placeholder"))
  );

  const missingContactRoot = createFixture({
    files: { "PRIVACY.md": "## Contact\n\nTODO\n" }
  });
  t.after(() => rmSync(missingContactRoot, { recursive: true, force: true }));
  const missingContact = checkRelease(missingContactRoot);
  assert.ok(
    missingContact.errors.some((error) => error.includes("Contact section"))
  );

  const emptyRoot = createFixture({ files: { "PRIVACY.md": "" } });
  t.after(() => rmSync(emptyRoot, { recursive: true, force: true }));
  const empty = checkRelease(emptyRoot);
  assert.ok(empty.errors.some((error) => error.includes("PRIVACY.md is empty")));
});

test("checkRelease reports malformed JSON and manifest-referenced files", (t) => {
  const nullRoot = createFixture({
    files: { "manifest.json": "null" }
  });
  t.after(() => rmSync(nullRoot, { recursive: true, force: true }));
  const nullResult = checkRelease(nullRoot);
  assert.equal(nullResult.ok, false);
  assert.ok(nullResult.errors.some((error) => error.includes("JSON object")));

  const missingIconRoot = createFixture({
    missing: ["icons/icon16.png"]
  });
  t.after(() => rmSync(missingIconRoot, { recursive: true, force: true }));
  const missingIcon = checkRelease(missingIconRoot);
  assert.ok(
    missingIcon.errors.some(
      (error) =>
        error.includes("manifest-referenced file") &&
        error.includes("icons/icon16.png")
    )
  );

  const emptyScriptRoot = createFixture({
    files: { "src/background.js": "" }
  });
  t.after(() => rmSync(emptyScriptRoot, { recursive: true, force: true }));
  const emptyScript = checkRelease(emptyScriptRoot);
  assert.ok(
    emptyScript.errors.some((error) => error.includes("required file is empty"))
  );
});

test("PACKAGE_FILES lists the extension runtime files only", () => {
  assert.equal(PACKAGE_FILES.includes("manifest.json"), true);
  assert.equal(PACKAGE_FILES.includes("PRIVACY.md"), true);
  assert.equal(PACKAGE_FILES.includes("LICENSE"), true);
  for (const file of REQUIRED_FILES) {
    assert.equal(PACKAGE_FILES.includes(file), true, file);
  }
  assert.equal(PACKAGE_FILES.some((file) => file.startsWith("tests/")), false);
});

test("packageExtension creates a zip with the exact runtime files", (t) => {
  const root = createFixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const result = packageExtension(root);
  assert.equal(result.ok, true, result.errors?.join("\n"));
  assert.equal(result.version, "1.2.3");
  const list = spawnSync("unzip", ["-Z1", result.outputPath], {
    encoding: "utf8"
  });
  assert.equal(list.status, 0);
  const entries = list.stdout
    .split(/\r?\n/)
    .filter((entry) => entry && !entry.endsWith("/"))
    .sort();
  assert.deepEqual(entries, [...PACKAGE_FILES].sort());
});

test("CLI works through a symlinked script path", (t) => {
  const root = createFixture();
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const link = join(root, "release-check-link.mjs");
  const scriptPath = fileURLToPath(
    new URL("../scripts/release-check.mjs", import.meta.url)
  );
  symlinkSync(scriptPath, link);
  const result = spawnSync(process.execPath, [link], {
    cwd: root,
    encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /release check passed: version 1\.2\.3/);
});
