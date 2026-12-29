/* eslint-disable @typescript-eslint/no-require-imports -- These scripts use CommonJS. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { baselineSources, cases, compare } = require("./check-tests.cjs");

const root = path.resolve(__dirname, "../..");
const sources = baselineSources(root);
const baseline = new Map([...sources].map(([file, source]) => [file, cases(file, source)]));
const sample = "api/client/tokenStorage.test.ts";

function isolatedCopy() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "migration-tests-"));
  for (const [file, source] of sources) {
    const destination = path.join(dir, file);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, source);
  }
  return dir;
}

test("baseline test files and cases remain present in an isolated copy", () => {
  const dir = isolatedCopy();
  try {
    assert.ok(baseline.size > 0);
    assert.deepEqual(compare(dir, baseline), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("deleting a file or disabling one case in an existing file is detected", () => {
  const dir = isolatedCopy();
  try {
    const file = path.join(dir, sample);
    const source = fs.readFileSync(file, "utf8");
    const mutated = source.replace(/\bit\(/, "it.skip(");
    assert.notEqual(mutated, source);
    fs.writeFileSync(file, mutated);
    assert.match(
      compare(dir, baseline).join("\n"),
      /missing test case: api\/client\/tokenStorage\.test\.ts/,
    );
    fs.unlinkSync(file);
    assert.match(
      compare(dir, baseline).join("\n"),
      /missing test file: api\/client\/tokenStorage\.test\.ts/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("moves and case removals require existing repository evidence", () => {
  const dir = isolatedCopy();
  try {
    const target = "api/client/moved.test.ts";
    fs.renameSync(path.join(dir, sample), path.join(dir, target));
    const entry = {
      from: sample,
      to: target,
      reason: "Move tests with token storage",
      evidence: "docs/migration/move.md",
    };
    assert.match(compare(dir, baseline, { files: [entry] }).join("\n"), /invalid file migration/);
    const evidence = path.join(dir, entry.evidence);
    fs.mkdirSync(path.dirname(evidence), { recursive: true });
    fs.writeFileSync(evidence, "# Token storage test move\n");
    assert.deepEqual(compare(dir, baseline, { files: [entry] }), []);
    assert.match(
      compare(dir, baseline, { files: [{ ...entry, evidence: "../move.md" }] }).join("\n"),
      /invalid file migration/,
    );
    fs.writeFileSync(evidence, "");
    assert.match(compare(dir, baseline, { files: [entry] }).join("\n"), /invalid file migration/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("hooks and skipped suites do not count as active cases", () => {
  const result = cases(
    "example.test.ts",
    `
    test.beforeEach(async () => {});
    describe.skip("disabled", () => { it("hidden", () => {}); });
    describe("group", () => { it.each([1])("works", () => {}); });
  `,
  );
  assert.deepEqual([...result], [['["group","works"]', 1]]);
});

test("case exceptions require a real evidence path and reason", () => {
  const dir = isolatedCopy();
  try {
    const file = path.join(dir, sample);
    const source = fs.readFileSync(file, "utf8");
    fs.writeFileSync(file, source.replace(/\bit\(/, "it.skip("));
    const errors = compare(dir, baseline);
    const missing = errors.find((error) => error.startsWith("missing test case: " + sample + " "));
    assert.ok(missing);
    const name = missing.slice(("missing test case: " + sample + " ").length);
    const entry = { path: sample, name, reason: "Covered by replacement", evidence: "evidence.md" };
    assert.match(compare(dir, baseline, { cases: [entry] }).join("\n"), /invalid case migration/);
    fs.writeFileSync(path.join(dir, entry.evidence), "# Reviewed replacement\n");
    assert.deepEqual(compare(dir, baseline, { cases: [entry] }), []);
    assert.match(
      compare(dir, baseline, { cases: [{ ...entry, reason: "" }] }).join("\n"),
      /invalid case migration/,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
