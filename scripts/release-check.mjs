import {
  existsSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync
} from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VERSION_RE = /^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REQUIRED_FILES = [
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
  "src/lib/validate.js",
  "options.html",
  "options.js",
  "options.css"
];

export const PACKAGE_FILES = [
  "manifest.json",
  ...REQUIRED_FILES,
  "PRIVACY.md",
  "LICENSE"
];

export function isValidVersion(version) {
  if (typeof version !== "string" || !VERSION_RE.test(version)) {
    return false;
  }
  return version.split(".").every((part) => Number(part) <= 65535);
}

function readText(file) {
  try {
    return { ok: true, value: readFileSync(file, "utf8") };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function readJson(file) {
  const result = readText(file);
  if (!result.ok) return result;
  try {
    const value = JSON.parse(result.value);
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, error: "expected a JSON object" };
    }
    return { ok: true, value };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

function checkFile(root, file, errors, label = "required file") {
  const full = join(root, file);
  if (!existsSync(full)) {
    errors.push(`${label} is missing: ${file}`);
    return false;
  }
  try {
    const stat = statSync(full);
    if (!stat.isFile()) {
      errors.push(`${label} is not a file: ${file}`);
      return false;
    }
    if (stat.size === 0) {
      errors.push(`${label} is empty: ${file}`);
      return false;
    }
    return true;
  } catch (error) {
    errors.push(`${label} is unreadable: ${file}`);
    return false;
  }
}

function collectManifestFiles(manifest) {
  const files = new Set();
  if (typeof manifest?.background?.service_worker === "string") {
    files.add(manifest.background.service_worker);
  }
  for (const script of manifest?.content_scripts || []) {
    for (const file of script.js || []) files.add(file);
    for (const file of script.css || []) files.add(file);
  }
  if (typeof manifest?.options_ui?.page === "string") {
    files.add(manifest.options_ui.page);
  }
  for (const file of Object.values(manifest?.icons || {})) files.add(file);
  for (const file of Object.values(manifest?.action?.default_icon || {})) {
    files.add(file);
  }
  return [...files];
}

function hasContactEmail(privacy) {
  const lines = privacy.split(/\r?\n/);
  const index = lines.findIndex((line) => /^##\s+Contact\s*$/i.test(line));
  if (index === -1) return false;
  const rest = lines.slice(index + 1).join("\n");
  const nextHeading = rest.search(/^##\s+/m);
  const section = (nextHeading === -1 ? rest : rest.slice(0, nextHeading)).trim();
  if (!section) return false;
  return section
    .split(/\s+/)
    .some((token) => EMAIL_RE.test(token.replace(/^[<"(]+|[>")]+$/g, "")));
}

export function checkRelease(root = process.cwd()) {
  const errors = [];
  const manifestResult = readJson(join(root, "manifest.json"));
  const packageResult = readJson(join(root, "package.json"));

  if (!manifestResult.ok) {
    errors.push(`manifest.json is not valid JSON: ${manifestResult.error}`);
  }
  if (!packageResult.ok) {
    errors.push(`package.json is not valid JSON: ${packageResult.error}`);
  }

  const manifest = manifestResult.ok ? manifestResult.value : null;
  const pkg = packageResult.ok ? packageResult.value : null;
  const manifestVersion = manifest?.version;
  const packageVersion = pkg?.version;

  if (manifest && !isValidVersion(manifestVersion)) {
    errors.push(
      `manifest.json version is not a valid version: ${manifestVersion}`
    );
  }
  if (pkg && !isValidVersion(packageVersion)) {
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

  if (manifest) {
    if (manifest.manifest_version !== 3) {
      errors.push("manifest.json manifest_version must be 3");
    }
    if (typeof manifest.name !== "string" || !manifest.name.trim()) {
      errors.push("manifest.json name is missing");
    }
    for (const file of collectManifestFiles(manifest)) {
      if (typeof file !== "string" || !file.trim()) {
        errors.push("manifest.json references an empty path");
        continue;
      }
      if (file.startsWith("/") || file.split("/").includes("..")) {
        errors.push(`manifest.json references an unsafe path: ${file}`);
        continue;
      }
      checkFile(root, file, errors, "manifest-referenced file");
    }
  }

  const privacyPath = join(root, "PRIVACY.md");
  const privacyResult = readText(privacyPath);
  if (!privacyResult.ok) {
    errors.push("PRIVACY.md is missing or unreadable");
  } else {
    const privacy = privacyResult.value;
    if (!privacy.trim()) {
      errors.push("PRIVACY.md is empty");
    }
    if (privacy.includes("[YOUR CONTACT EMAIL]")) {
      errors.push("PRIVACY.md still contains the contact placeholder");
    } else if (!hasContactEmail(privacy)) {
      errors.push("PRIVACY.md Contact section needs an email address");
    }
  }

  const licenseResult = readText(join(root, "LICENSE"));
  if (!licenseResult.ok) {
    errors.push("LICENSE is missing or unreadable");
  } else if (!licenseResult.value.trim()) {
    errors.push("LICENSE is empty");
  }

  for (const file of REQUIRED_FILES) {
    checkFile(root, file, errors);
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

export function packageExtension(root = process.cwd(), output) {
  const result = checkRelease(root);
  if (!result.ok) {
    return { ok: false, errors: result.errors };
  }

  const version = result.versions.manifest;
  const outputPath = resolve(
    root,
    output || `x-style-translator-v${version}.zip`
  );
  rmSync(outputPath, { force: true });

  const zip = spawnSync("zip", ["-q", outputPath, ...PACKAGE_FILES], {
    cwd: root,
    encoding: "utf8"
  });
  if (zip.error) {
    return {
      ok: false,
      errors: [`failed to run zip: ${zip.error.message}`]
    };
  }
  if (zip.status !== 0) {
    return {
      ok: false,
      errors: [`zip failed: ${(zip.stderr || zip.stdout || "").trim()}`]
    };
  }

  const verify = spawnSync("unzip", ["-Z1", outputPath], { encoding: "utf8" });
  if (verify.error || verify.status !== 0) {
    return {
      ok: false,
      errors: ["failed to verify zip contents"]
    };
  }
  const entries = verify.stdout.split(/\r?\n/).filter(Boolean);
  const fileEntries = entries.filter((entry) => !entry.endsWith("/"));
  const expected = [...PACKAGE_FILES].sort();
  const actual = [...fileEntries].sort();
  if (
    expected.length !== actual.length ||
    expected.some((file, index) => file !== actual[index])
  ) {
    const missing = expected.filter((file) => !actual.includes(file));
    const extra = actual.filter((file) => !expected.includes(file));
    return {
      ok: false,
      errors: [
        `zip contents mismatch: missing=${missing.join(",") || "none"} extra=${extra.join(",") || "none"}`
      ]
    };
  }

  return { ok: true, outputPath, version };
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return (
      realpathSync(resolve(process.argv[1])) ===
      realpathSync(fileURLToPath(import.meta.url))
    );
  } catch {
    return false;
  }
}

if (isMainModule()) {
  try {
    const args = process.argv.slice(2);
    if (args.includes("--package")) {
      const result = packageExtension(process.cwd());
      if (!result.ok) {
        for (const error of result.errors) {
          console.error(`release check: ${error}`);
        }
        process.exitCode = 1;
      } else {
        console.log(
          `release package created: ${result.outputPath} (version ${result.version})`
        );
      }
    } else if (args.length > 0) {
      console.error(`release-check: unknown argument: ${args[0]}`);
      process.exitCode = 2;
    } else {
      const result = checkRelease(process.cwd());
      if (result.ok) {
        console.log(
          `release check passed: version ${result.versions.manifest}`
        );
      } else {
        for (const error of result.errors) {
          console.error(`release check: ${error}`);
        }
        process.exitCode = 1;
      }
    }
  } catch (error) {
    console.error(`release check: ${error.message}`);
    process.exitCode = 1;
  }
}
