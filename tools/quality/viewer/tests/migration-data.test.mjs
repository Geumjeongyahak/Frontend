import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readMigrationData, sanitizeMigrationData } from "../scripts/migration-data.mjs";

const commit = "a".repeat(40);
function fixture() {
  return {
    schemaVersion: 1,
    baseline: commit,
    inventoryCommit: commit,
    businesses: [{ id: "B02", name: "시간표", role: "관리자", sourceRefs: ["api/lesson/test.ts"] }],
    routes: [
      {
        id: "R01",
        url: "/admin",
        file: "app/admin/page.tsx",
        businessIds: ["B02"],
        scenarioIds: ["B02-normal"],
      },
    ],
    scenarios: [
      {
        id: "B02-normal",
        businessId: "B02",
        role: "관리자",
        level: "browser",
        expected: "표시",
        status: "PASS",
        commit,
        evidence: ["docs/migration/evidence.md"],
      },
    ],
  };
}
test("publishes only approved fields and preserves status and safe evidence", () => {
  const m = fixture();
  m.scenarios[0].input = "private input";
  m.scenarios[0].evidence.push("https://evil.example/secret", "../private");
  m.businesses[0].sourceRefs.push("../secret.ts");
  const d = sanitizeMigrationData(m, { pr: 42, owner: "private owner" }, commit);
  assert.equal(d.pr, 42);
  assert.deepEqual(d.scenarios[0].evidence, { commit, paths: ["docs/migration/evidence.md"] });
  assert.deepEqual(d.businesses[0].sources, ["api/lesson/test.ts"]);
  assert.doesNotMatch(JSON.stringify(d), /private input|private owner|evil.example/);
});
test("rejects unsafe labels, links and paths", () => {
  const m = fixture();
  m.scenarios[0].expected = "token=secret";
  m.routes[0].url = "/../private";
  m.routes[0].file = "app/../../private.ts";
  m.businesses[0].name = "user@example.com";
  const d = sanitizeMigrationData(m, {}, "bad");
  assert.equal(d.scenarios[0].expected, "");
  assert.equal(d.businesses[0].name, "");
  assert.equal(d.routes.length, 0);
  assert.equal(d.buildCommit, null);
});
test("missing and malformed files produce an unavailable view", () => {
  const root = mkdtempSync(join(tmpdir(), "migration-view-"));
  try {
    assert.equal(readMigrationData(root, commit).available, false);
    mkdirSync(join(root, "docs/migration"), { recursive: true });
    writeFileSync(join(root, "docs/migration/verification-matrix.json"), "{");
    assert.equal(readMigrationData(root, commit).available, false);
    writeFileSync(
      join(root, "docs/migration/verification-matrix.json"),
      JSON.stringify({ schemaVersion: 9 }),
    );
    assert.equal(readMigrationData(root, commit).available, false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("all supported statuses remain distinct", () => {
  const m = fixture();
  m.scenarios = ["NOT RUN", "FAIL", "PASS", "N/A"].map((status, i) => ({
    ...m.scenarios[0],
    id: "S" + i,
    status,
    reason: "적용 제외",
  }));
  assert.deepEqual(
    sanitizeMigrationData(m, {}, commit).scenarios.map((s) => s.status),
    ["NOT RUN", "FAIL", "PASS", "N/A"],
  );
});

test("unsubstantiated results are not counted as executed", () => {
  const m = fixture();
  m.scenarios = ["PASS", "FAIL", "N/A"].map((status, i) => ({
    ...m.scenarios[0],
    id: "S" + i,
    status,
    evidence: [],
    commit: null,
  }));
  const d = sanitizeMigrationData(m, { completed: [{ pr: 7, mergeCommit: commit }] }, commit);
  assert.deepEqual(
    d.scenarios.map((s) => s.status),
    ["NOT RUN", "NOT RUN", "NOT RUN"],
  );
  assert.deepEqual(d.lastMerged, { pr: 7, commit });
});
