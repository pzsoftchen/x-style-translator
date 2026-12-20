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

test("CI verifies Agent Notes with the pinned DAB version", () => {
  const pinned = gateSnapshot.generated.dabVersion.replaceAll(".", "\\.");
  for (const path of [
    "../.github/workflows/dab.yml",
    "../.github/workflows/release.yml"
  ]) {
    const content = readFileSync(new URL(path, import.meta.url), "utf8");
    assert.match(
      content,
      new RegExp(`@saydone/dab@${pinned} notes verify --json`)
    );
  }
});

test("gate snapshot requires npm run check as the lint command", () => {
  assert.deepEqual(gateSnapshot.gates.code.commands.lint, {
    command: "npm run check",
    mode: "required"
  });
});

test("gate snapshot classifies PRIVACY.md and LICENSE as documentation", () => {
  assert.ok(gateSnapshot.gates.change.paths.docs.includes("PRIVACY.md"));
  assert.ok(gateSnapshot.gates.change.paths.docs.includes("LICENSE"));
});

test("gate snapshot classifies project source as code", () => {
  for (const pattern of [
    "src/**",
    "manifest.json",
    "package.json",
    "options.js",
    "options.html",
    "options.css",
    "icons/**",
    "scripts/release-check.mjs"
  ]) {
    assert.ok(gateSnapshot.gates.change.paths.code.includes(pattern));
  }
});

test("manifest and package versions stay aligned", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
  );
  const pkg = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8")
  );
  assert.equal(manifest.version, pkg.version);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  for (const part of manifest.version.split(".")) {
    assert.match(part, /^(0|[1-9]\d{0,4})$/);
    assert.ok(Number(part) <= 65535);
  }
});

test("project declares and ships the MIT license", () => {
  const pkg = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8")
  );
  const license = readFileSync(
    new URL("../LICENSE", import.meta.url),
    "utf8"
  );
  assert.equal(pkg.license, "MIT");
  assert.match(license, /^MIT License/);
  assert.match(license, /Permission is hereby granted/);
});

test("English README is default and links to the Chinese README", () => {
  const english = readFileSync(
    new URL("../README.md", import.meta.url),
    "utf8"
  );
  const chinese = readFileSync(
    new URL("../README.zh.md", import.meta.url),
    "utf8"
  );
  assert.match(english, /\[简体中文\]\(README\.zh\.md\)/);
  assert.match(chinese, /\[English\]\(README\.md\)/);
});

test("README documents independent reply generation and native-first ordering", () => {
  const english = readFileSync(
    new URL("../README.md", import.meta.url),
    "utf8"
  );
  const chinese = readFileSync(
    new URL("../README.zh.md", import.meta.url),
    "utf8"
  );
  assert.match(english, /generated independently in parallel/i);
  assert.match(english, /matches your configured native language/i);
  assert.match(chinese, /独立并行生成/);
  assert.match(chinese, /原帖语言与配置母语一致/);
});

test("Chrome Web Store graphic assets exist with expected dimensions", () => {
  const assets = [
    ["../store/screenshots/01-settings.png", 1280, 800],
    ["../store/screenshots/02-translation-preview.png", 1280, 800],
    ["../store/screenshots/03-reply-suggestions.png", 1280, 800],
    ["../store/promo/small-promo-440x280.png", 440, 280]
  ];
  for (const [path, width, height] of assets) {
    const png = readFileSync(new URL(path, import.meta.url));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), width);
    assert.equal(png.readUInt32BE(20), height);
  }
});

test("Chrome Web Store materials match the current extension version", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
  );
  const tag = `v${manifest.version}`;
  const zipName = `x-style-translator-${tag}.zip`;
  for (const file of [
    "../store/README.md",
    "../store/listing.md",
    "../store/privacy-practices.md"
  ]) {
    const content = readFileSync(new URL(file, import.meta.url), "utf8");
    assert.ok(content.includes(tag), `${file} should mention ${tag}`);
  }
  const storeReadme = readFileSync(
    new URL("../store/README.md", import.meta.url),
    "utf8"
  );
  assert.ok(storeReadme.includes(zipName));
});

test("extension descriptions describe English translation and native-language replies", () => {
  const manifest = JSON.parse(
    readFileSync(new URL("../manifest.json", import.meta.url), "utf8")
  );
  const pkg = JSON.parse(
    readFileSync(new URL("../package.json", import.meta.url), "utf8")
  );
  assert.ok(manifest.description.length <= 132);
  assert.match(manifest.description, /natural English/i);
  assert.match(manifest.description, /native language/i);
  assert.match(pkg.description, /natural English/i);
  assert.match(pkg.description, /native language/i);
});

test("extension icons are valid PNG files with matching dimensions", () => {
  for (const size of [16, 32, 48, 128]) {
    const png = readFileSync(
      new URL(`../icons/icon${size}.png`, import.meta.url)
    );
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});

test("release workflow validates tags and builds the extension package", () => {
  const releaseWorkflow = readFileSync(
    new URL("../.github/workflows/release.yml", import.meta.url),
    "utf8"
  );
  assert.match(releaseWorkflow, /tags:\s*\n\s*-\s*["']?v\*["']?/);
  assert.match(releaseWorkflow, /^permissions:\n  contents: read/m);
  assert.equal(
    (releaseWorkflow.match(/persist-credentials: false/g) || []).length,
    2
  );
  assert.match(
    releaseWorkflow,
    new RegExp(
      `@saydone/dab@${gateSnapshot.generated.dabVersion.replaceAll(".", "\\.")} normalize`
    )
  );
  assert.match(releaseWorkflow, /node scripts\/dab-check\.mjs --strict/);
  assert.match(releaseWorkflow, /npm run release:check/);
  assert.match(
    releaseWorkflow,
    /node scripts\/release-check\.mjs --package/
  );
  assert.match(releaseWorkflow, /test "v\$\{\{ steps\.version\.outputs\.version \}\}" = "\$\{GITHUB_REF_NAME\}"/);
  assert.match(releaseWorkflow, /actions\/upload-artifact@v7/);
  assert.match(releaseWorkflow, /actions\/download-artifact@v8/);
  assert.match(releaseWorkflow, /permissions:\n      contents: write/);
  assert.match(releaseWorkflow, /gh release create/);
});
