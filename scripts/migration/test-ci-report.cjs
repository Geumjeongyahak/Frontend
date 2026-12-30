/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS tests. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { revisions, classify, render, collect } = require("./ci-report.cjs");

const sha = "a".repeat(40);

test("keeps PR head, base and checkout distinct and rejects unsafe values", () => {
  assert.deepEqual(
    revisions({ MIGRATION_BASE_SHA: sha, MIGRATION_HEAD_SHA: "b".repeat(40) }, "c".repeat(40)),
    {
      base: sha,
      head: "b".repeat(40),
      checkout: "c".repeat(40),
    },
  );
  assert.deepEqual(revisions({ MIGRATION_BASE_SHA: "$(echo unsafe)" }, "bad"), {
    base: null,
    head: null,
    checkout: null,
  });
});

test("distinguishes failure, missing, skipped and model unverified", () => {
  assert.equal(classify({ status: 1 }, "plain").status, "FAIL");
  assert.equal(classify({ error: { code: "ETIMEDOUT" } }, "plain").status, "NOT RUN");
  const record = classify(
    {
      status: 0,
      stdout: JSON.stringify({
        status: "WARN",
        modelStatus: "unverified",
        findings: [{ code: "MODEL_POLICY", message: "$(unsafe)" }],
      }),
    },
    "records",
  );
  assert.equal(record.status, "WARN");
  assert.equal(record.model, "unverified");
  assert.equal(record.findings, 1);
  assert.doesNotMatch(JSON.stringify(record), /unsafe/);
  assert.equal(classify({ status: 0, stdout: "unexpected" }, "records").status, "MISSING");
});

test("reports absent prerequisites and never emits arbitrary child output", () => {
  const report = collect({
    env: { GITHUB_EVENT_NAME: "workflow_dispatch" },
    checkout: sha,
    exists: () => false,
    run: () => {
      throw new Error("must not run");
    },
  });
  assert.ok(report.checks.some((c) => c.status === "MISSING"));
  assert.ok(report.checks.some((c) => c.status === "NOT RUN"));
  assert.doesNotMatch(render(report), /unsafe|must not run/);
});

test("summarizes only known record codes without exposing child text", () => {
  const record = classify(
    {
      status: 0,
      stdout: JSON.stringify({
        status: "WARN",
        modelStatus: "missing",
        findings: [
          { code: "SECTION", message: "private" },
          { code: "SECTION" },
          { code: "UNSAFE" },
          { code: "$(unsafe)" },
        ],
      }),
    },
    "records",
  );
  assert.deepEqual(record.codes, { SECTION: 2 });
  assert.equal(record.findings, 4);
  const summary = render({
    revisions: revisions({}, null),
    checks: [{ name: "check-records", ...record }],
  });
  assert.match(summary, /SECTION \| 2/);
  assert.doesNotMatch(summary, /UNSAFE|unsafe|private/);
  assert.equal(classify({ status: 0, stdout: "missing" }, "fsd").status, "MISSING");
});

test("accepts the repository's recorded prior PR identifiers", () => {
  const progress = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, "../../docs/migration/progress.json"), "utf8"),
  );
  const prior = progress.completed.find((entry) => entry.pr === 301);
  assert.ok(prior && /^[a-f0-9]{40}$/.test(prior.mergeCommit));
  const report = collect({
    env: { MIGRATION_HEAD_SHA: prior.mergeCommit },
    checkout: sha,
    exists: () => false,
    run: () => {
      throw new Error("not expected");
    },
  });
  assert.equal(report.revisions.head, prior.mergeCommit);
  assert.match(render(report), /checkout/);
});
