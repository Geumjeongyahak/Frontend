import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sanitizePhaseEvidence, readPhaseEvidence } from "../scripts/phase-evidence.mjs";

const sha = "a".repeat(40);
const median = { loadMs: 42, requests: 3, transferBytes: 100, jsEncodedBytes: 50, overflowPx: 0 };
const sample = {
  revision: sha,
  route: "/admin",
  viewport: { width: 1440, height: 960 },
  cold: { median },
  warm: { median },
};

test("sanitizes recorded merges and separates P0 and P1 measurements", () => {
  const data = sanitizePhaseEvidence(
    {
      phase: 2,
      task: "P2-05",
      pr: 42,
      status: "in_progress",
      completed: [
        { task: "P1-08", pr: 30, mergeCommit: sha, checks: "verify PASS", secret: "private" },
      ],
    },
    [[sample], [sample]],
    { status: "findings", count: 2 },
  );
  assert.equal(data.fsd.status, "findings");
  assert.equal(data.progress.completed[0].pr, 30);
  assert.equal(data.performance[0].phase, "P0");
  assert.equal(data.performance[1].phase, "P1");
  assert.equal(data.performance[0].warm.loadMs, 42);
  assert.doesNotMatch(JSON.stringify(data), /private/);
});

test("missing or malformed inputs remain unknown and unsafe values are not published", () => {
  const data = sanitizePhaseEvidence(
    { pr: -1, completed: [{ pr: 1, mergeCommit: "bad" }] },
    [[{ ...sample, route: "https://evil.example", cold: { median: { loadMs: -1 } } }], null],
    { status: "unexpected", count: -1 },
  );
  assert.equal(data.fsd.status, "unknown");
  assert.equal(data.progress.pr, null);
  assert.deepEqual(data.progress.completed, []);
  assert.deepEqual(data.performance, []);
  const root = mkdtempSync(join(tmpdir(), "phase-evidence-"));
  try {
    mkdirSync(join(root, "docs/migration"), { recursive: true });
    writeFileSync(join(root, "docs/migration/progress.json"), "{");
    const missing = readPhaseEvidence(root, () => {
      throw new Error("unavailable");
    });
    assert.equal(missing.fsd.status, "unknown");
    assert.equal(missing.progress.available, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("removes query strings from recorded routes before publication", () => {
  const result = sanitizePhaseEvidence(
    {},
    [[{ ...sample, route: "/auth/reset-password?email=test@example.test" }]],
    null,
  );
  assert.equal(result.performance[0].route, "/auth/reset-password");
  assert.doesNotMatch(JSON.stringify(result), /example.test/);
});
