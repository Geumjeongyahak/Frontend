/* eslint-disable @typescript-eslint/no-require-imports -- These scripts use CommonJS. */
const fs = require("node:fs");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { isDeepStrictEqual } = require("node:util");

const SOURCE = "f91ea9b9aba255fe2451c38a3dacd2e613d5daca";
const BACKEND = "dc1f48003764a26f3fe2ac5cbca865990228073d";
const required = [
  "docs/migration/verification-matrix.json",
  "docs/migration/state-map.json",
  "docs/migration/api-map.json",
  "docs/migration/migration-map.json",
  "docs/migration/reports/P0-06-public.json",
  "docs/migration/reports/P0-01-browser.md",
  "docs/migration/tasks/P0-03.md",
  "tools/quality/browser/playwright.config.ts",
  "tools/quality/verification/playwright.config.ts",
  "package-lock.json",
];
const backendFiles = [
  "scripts/browser-e2e.sh",
  "scripts/browser-e2e/compose.yml",
  "scripts/browser-e2e/smoke.py",
];
const hash = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const serialize = (value) => JSON.stringify(value);
function git(repo, args) {
  return execFileSync("git", ["-C", repo, ...args], {
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      GIT_NO_LAZY_FETCH: "1",
      GIT_ALLOW_PROTOCOL: "",
      GIT_TERMINAL_PROMPT: "0",
    },
  });
}
function commitInfo(repo, sha) {
  if (typeof sha !== "string" || !/^[a-f0-9]{40}$/.test(sha))
    throw new Error("Full commit SHA required");
  const resolved = git(repo, ["rev-parse", "--verify", sha + "^{commit}"])
    .toString()
    .trim();
  if (resolved !== sha) throw new Error("Commit identity mismatch");
  return {
    commit: sha,
    tree: git(repo, ["rev-parse", sha + "^{tree}"])
      .toString()
      .trim(),
  };
}
function list(repo, sha) {
  return git(repo, ["ls-tree", "-rz", "--name-only", sha]).toString().split("\0").filter(Boolean);
}
function blob(repo, sha, file) {
  return git(repo, ["show", sha + ":" + file]);
}
function artifact(repo, sha, file) {
  const bytes = blob(repo, sha, file);
  return { path: file, sha256: hash(bytes), bytes: bytes.length };
}
function parse(bytes) {
  return JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/, ""));
}
function createManifest({ frontend, backend, sourceCommit, backendCommit, toolsCommit }) {
  const source = commitInfo(frontend, sourceCommit);
  const isolatedBackend = commitInfo(backend, backendCommit);
  const tools = commitInfo(frontend, toolsCommit);
  const files = list(frontend, toolsCommit);
  for (const file of required)
    if (!files.includes(file)) throw new Error("Missing tools artifact: " + file);
  const sourceFiles = list(frontend, sourceCommit);
  if (!sourceFiles.includes("package-lock.json")) throw new Error("Missing source lockfile");
  const backendPaths = list(backend, backendCommit);
  for (const file of backendFiles)
    if (!backendPaths.includes(file)) throw new Error("Missing backend artifact: " + file);
  const browser = files.filter(
    (file) =>
      /^tools\/quality\/(?:browser|verification)\/.*\.pw\.ts$/.test(file) ||
      /^tools\/quality\/viewer\/e2e\/.*\.spec\.ts$/.test(file),
  );
  if (
    !browser.some((file) => file.startsWith("tools/quality/browser/")) ||
    !browser.includes("tools/quality/verification/public.pw.ts")
  )
    throw new Error("Missing browser tests");
  const locks = files.filter(
    (file) =>
      /(^|\/)package-lock\.json$/.test(file) &&
      (file === "package-lock.json" || file.startsWith("tools/quality/")),
  );
  const evidence = files.filter((file) =>
    /^docs\/migration\/(?:tasks|reports)\/P0-\d+[^/]*\.md$/.test(file),
  );
  const selected = [...new Set([...required, ...browser, ...locks, ...evidence])].sort();
  const matrix = parse(blob(frontend, toolsCommit, "docs/migration/verification-matrix.json"));
  if (matrix.baseline !== sourceCommit || !Array.isArray(matrix.scenarios))
    throw new Error("Matrix source mismatch");
  const counts = {};
  for (const scenario of matrix.scenarios) {
    if (typeof scenario.status !== "string" || !scenario.status.trim())
      throw new Error("Missing scenario status");
    counts[scenario.status] = (counts[scenario.status] ?? 0) + 1;
  }
  const metrics = parse(blob(frontend, toolsCommit, "docs/migration/reports/P0-06-public.json"));
  if (!Array.isArray(metrics)) throw new Error("Invalid public metrics");
  const qualityTask = blob(frontend, toolsCommit, "docs/migration/tasks/P0-03.md").toString();
  const qualityLink = qualityTask.match(/\[원본 스냅샷\]\((https:\/\/[^)]+)\)/)?.[1];
  if (!qualityLink) throw new Error("Missing original quality evidence link");
  const baseUrl = "https://github.com/Geumjeongyahak/Frontend/blob/" + toolsCommit + "/";
  const manifest = {
    schemaVersion: 1,
    source,
    isolatedBackend,
    verificationTools: tools,
    sourceLock: artifact(frontend, sourceCommit, "package-lock.json"),
    backendArtifacts: backendFiles.map((file) => artifact(backend, backendCommit, file)),
    artifacts: selected.map((file) => artifact(frontend, toolsCommit, file)),
    scenarioStatusCounts: Object.fromEntries(
      Object.entries(counts).sort(([a], [b]) => a.localeCompare(b, "en")),
    ),
    publicMetrics: {
      records: metrics.length,
      revisions: [...new Set(metrics.map((record) => record.revision))].sort(),
      routes: [...new Set(metrics.map((record) => record.route))].sort(),
    },
    browserTests: browser.sort(),
    evidence: {
      source: "https://github.com/Geumjeongyahak/Frontend/commit/" + sourceCommit,
      isolatedBackend: "https://github.com/Geumjeongyahak/Backend/commit/" + backendCommit,
      originalQuality: { url: qualityLink, verification: "linked-not-fetched" },
      tasksAndReports: evidence.sort().map((file) => baseUrl + file),
    },
  };
  return { ...manifest, manifestSha256: hash(serialize(manifest)) };
}
function verifyManifest(
  manifest,
  { frontend, backend, expectedSha256 },
  policy = { source: SOURCE, backend: BACKEND },
) {
  if (manifest?.schemaVersion !== 1) throw new Error("Unsupported manifest version");
  if (
    manifest.source?.commit !== policy.source ||
    manifest.isolatedBackend?.commit !== policy.backend
  )
    throw new Error("Unexpected baseline commits");
  const expected = createManifest({
    frontend,
    backend,
    sourceCommit: policy.source,
    backendCommit: policy.backend,
    toolsCommit: manifest.verificationTools?.commit,
  });
  if (expectedSha256 && expected.manifestSha256 !== expectedSha256)
    throw new Error("Pinned manifest digest mismatch");
  if (!isDeepStrictEqual(manifest, expected)) throw new Error("Manifest differs from Git evidence");
  return expected.manifestSha256;
}

function main(args) {
  const [command, ...rest] = args;
  const options = {};
  let input;
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith("--") && command === "verify" && !input) {
      input = rest[i];
      continue;
    }
    const key = rest[i].slice(2);
    if (
      !rest[i].startsWith("--") ||
      !["frontend", "backend", "tools-commit", "out", "expected-sha256"].includes(key) ||
      !rest[i + 1] ||
      rest[i + 1].startsWith("--") ||
      options[key]
    )
      throw new Error("Invalid arguments");
    options[key] = rest[++i];
  }
  if (!["create", "verify"].includes(command) || !options.frontend || !options.backend)
    throw new Error(
      "Usage: create --frontend DIR --backend DIR --tools-commit SHA [--out FILE] | verify FILE --frontend DIR --backend DIR [--expected-sha256 HASH]",
    );
  if (command === "create") {
    if (input || options["expected-sha256"]) throw new Error("Invalid create arguments");
    const manifest = createManifest({
      frontend: options.frontend,
      backend: options.backend,
      sourceCommit: SOURCE,
      backendCommit: BACKEND,
      toolsCommit: options["tools-commit"],
    });
    const json = JSON.stringify(manifest, null, 2) + "\n";
    if (options.out) fs.writeFileSync(options.out, json, { flag: "wx" });
    else process.stdout.write(json);
  } else {
    if (!input || options.out || options["tools-commit"])
      throw new Error("Invalid verify arguments");
    const digest = verifyManifest(parse(fs.readFileSync(input)), {
      frontend: options.frontend,
      backend: options.backend,
      expectedSha256: options["expected-sha256"],
    });
    console.log("Verified manifest " + digest);
  }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { SOURCE, BACKEND, createManifest, verifyManifest, main };
