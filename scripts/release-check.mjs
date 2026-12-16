import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION_RE = /^\d+\.\d+\.\d+(?:\.\d+)?$/;
const REQUIRED_FILES = [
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
  "src/lib/validate.js",
  "options.html",
  "options.js",
  "options.css"
];

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    return { __error: error.message };
  }
}

export function checkRelease(root = process.cwd()) {
  const errors = [];
  const manifest = readJson(join(root, "manifest.json"));
  const pkg = readJson(join(root, "package.json"));

  for (const [label, data] of [
    ["manifest.json", manifest],
    ["package.json", pkg]
  ]) {
    if (data.__error) {
      errors.push(`${label} is not valid JSON: ${data.__error}`);
    }
  }

  const manifestVersion = manifest.version;
  const packageVersion = pkg.version;

  if (!VERSION_RE.test(String(manifestVersion || ""))) {
    errors.push(
      `manifest.json version is not a valid version: ${manifestVersion}`
    );
  }
  if (!VERSION_RE.test(String(packageVersion || ""))) {
    errors.push(
      `package.json version is not a valid version: ${packageVersion}`
    );
  }
  if (
    manifestVersion &&
    packageVersion &&
    manifestVersion !== packageVersion
  ) {
    errors.push(
      `version mismatch: manifest.json=${manifestVersion}, package.json=${packageVersion}`
    );
  }

  const privacyPath = join(root, "PRIVACY.md");
  if (!existsSync(privacyPath)) {
    errors.push("PRIVACY.md is missing");
  } else {
    const privacy = readFileSync(privacyPath, "utf8");
    if (!privacy.trim()) {
      errors.push("PRIVACY.md is empty");
    }
    if (privacy.includes("[YOUR CONTACT EMAIL]")) {
      errors.push("PRIVACY.md still contains the contact placeholder");
    }
  }

  for (const file of REQUIRED_FILES) {
    if (!existsSync(join(root, file))) {
      errors.push(`required file is missing: ${file}`);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    versions: {
      manifest: manifestVersion,
      package: packageVersion
    }
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const result = checkRelease(process.cwd());
  if (result.ok) {
    console.log(`release check passed: version ${result.versions.manifest}`);
  } else {
    for (const error of result.errors) {
      console.error(`release check: ${error}`);
    }
    process.exitCode = 1;
  }
}
