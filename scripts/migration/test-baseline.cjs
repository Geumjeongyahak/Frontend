/* eslint-disable @typescript-eslint/no-require-imports -- These scripts use CommonJS. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createManifest, verifyManifest } = require("./baseline.cjs");

function git(root, ...args) {
  return execFileSync(
    "git",
    [
      "-C",
      root,
      "-c",
      "core.hooksPath=" + path.join(root, "no-hooks"),
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, GIT_ALLOW_PROTOCOL: "", GIT_TERMINAL_PROMPT: "0" },
    },
  ).trim();
}
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "baseline-git-"));
  const files = {
    "package-lock.json": "{}",
    "docs/migration/verification-matrix.json": JSON.stringify({
      baseline: "PLACEHOLDER",
      scenarios: [{ status: "PASS" }, { status: "NOT RUN" }, { status: "NOT RUN" }],
    }),
    "docs/migration/state-map.json": "{}",
    "docs/migration/api-map.json": "{}",
    "docs/migration/migration-map.json": "{}",
    "docs/migration/reports/P0-06-public.json": JSON.stringify([
      { revision: "fixture", route: "/login" },
    ]),
    "docs/migration/reports/P0-01-browser.md": "Browser evidence",
    "docs/migration/tasks/P0-03.md": "[원본 스냅샷](https://example.test/quality)",
    "tools/quality/browser/playwright.config.ts": "export default {};",
    "tools/quality/browser/roles.pw.ts": "test('fixture', () => {});",
    "tools/quality/verification/playwright.config.ts": "export default {};",
    "tools/quality/verification/public.pw.ts": "test('fixture', () => {});",
    "scripts/browser-e2e.sh": "fixture",
    "scripts/browser-e2e/compose.yml": "fixture",
    "scripts/browser-e2e/smoke.py": "fixture",
  };
  git(root, "init", "-q");
  function write(file, content) {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
  function commit() {
    git(root, "add", ".");
    git(
      root,
      "-c",
      "user.name=Fixture",
      "-c",
      "user.email=fixture@example.test",
      "commit",
      "-qm",
      "fixture",
    );
    return git(root, "rev-parse", "HEAD");
  }
  write("package-lock.json", files["package-lock.json"]);
  const source = commit();
  files["docs/migration/verification-matrix.json"] = files[
    "docs/migration/verification-matrix.json"
  ].replace("PLACEHOLDER", source);
  for (const [file, content] of Object.entries(files)) write(file, content);
  const tools = commit();
  const options = {
    frontend: root,
    backend: root,
    sourceCommit: source,
    backendCommit: tools,
    toolsCommit: tools,
  };
  const policy = { source, backend: tools };
  return {
    root,
    write,
    commit,
    options,
    policy,
    cleanup: () => fs.rmSync(root, { recursive: true, force: true }),
  };
}

test("uses committed blobs, counts statuses, and verifies the manifest", () => {
  const f = fixture();
  try {
    const manifest = createManifest(f.options);
    assert.deepEqual(manifest.scenarioStatusCounts, { "NOT RUN": 2, PASS: 1 });
    assert.deepEqual(manifest.publicMetrics.routes, ["/login"]);
    assert.equal(manifest.browserTests.length, 2);
    f.write("docs/migration/state-map.json", '{"tampered":true}');
    assert.deepEqual(createManifest(f.options), manifest);
    assert.equal(
      verifyManifest(manifest, { ...f.options, expectedSha256: manifest.manifestSha256 }, f.policy),
      manifest.manifestSha256,
    );
  } finally {
    f.cleanup();
  }
});

test("rejects changed hashes, counts, evidence, and pinned digests", () => {
  const f = fixture();
  try {
    const manifest = createManifest(f.options);
    for (const change of [
      (m) => (m.artifacts[0].sha256 = "0".repeat(64)),
      (m) => m.scenarioStatusCounts.PASS++,
      (m) => (m.evidence.originalQuality.url = "https://example.test/changed"),
      (m) => (m.manifestSha256 = "0".repeat(64)),
    ]) {
      const altered = structuredClone(manifest);
      change(altered);
      assert.throws(
        () => verifyManifest(altered, f.options, f.policy),
        /differs from Git evidence/,
      );
    }
    assert.throws(
      () => verifyManifest(manifest, { ...f.options, expectedSha256: "0".repeat(64) }, f.policy),
      /Pinned manifest digest mismatch/,
    );
    assert.throws(() => verifyManifest(manifest, f.options), /Unexpected baseline commits/);
  } finally {
    f.cleanup();
  }
});

test("rejects abbreviated commits and mismatched matrix provenance", () => {
  const f = fixture();
  try {
    assert.throws(
      () => createManifest({ ...f.options, toolsCommit: "HEAD" }),
      /Full commit SHA required/,
    );
    f.write(
      "docs/migration/verification-matrix.json",
      JSON.stringify({ baseline: "wrong", scenarios: [] }),
    );
    const changed = f.commit();
    assert.throws(
      () => createManifest({ ...f.options, toolsCommit: changed }),
      /Matrix source mismatch/,
    );
  } finally {
    f.cleanup();
  }
});
