/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS report runner. */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync, execFileSync } = require("node:child_process");

const sha = (value) => (typeof value === "string" && /^[a-f0-9]{40}$/.test(value) ? value : null);
const recordCodes = new Set([
  "TITLE",
  "SECTION",
  "FILE",
  "REQUIRED_DOCS",
  "PATH",
  "VERSION",
  "RULE",
  "INPUT",
  "MODEL_ROLE",
  "MODEL_DESIGNATED",
  "MODEL_EFFORT",
  "MODEL_TRANSITION",
  "MODEL_USAGE",
  "MODEL_EVIDENCE",
  "MODEL_ACTUAL",
  "MODEL_REASON",
  "MODEL_POLICY",
  "MODEL_PROOF",
]);
function revisions(env, checkout) {
  return {
    base: sha(env.MIGRATION_BASE_SHA),
    head: sha(env.MIGRATION_HEAD_SHA),
    checkout: sha(checkout),
  };
}

function classify(result, kind) {
  if (result.error || result.signal || result.status === null)
    return {
      status: "NOT RUN",
      reason: result.error?.code === "ETIMEDOUT" ? "TIMEOUT" : "EXECUTION_ERROR",
    };
  if (kind === "fsd") {
    const count = result.stdout?.match(/^FSD dependency findings: (\d+)$/m)?.[1];
    if (count !== undefined)
      return {
        status: Number(count) || result.status !== 0 ? "FAIL" : "PASS",
        findings: Number(count),
      };
    return { status: result.status === 0 ? "MISSING" : "FAIL", reason: "INVALID_REPORT" };
  }
  if (result.status !== 0) return { status: "FAIL" };
  if (kind === "records") {
    try {
      const data = JSON.parse(result.stdout);
      if (
        !["PASS", "WARN", "SKIP"].includes(data.status) ||
        !["missing", "unverified", "verified"].includes(data.modelStatus) ||
        !Array.isArray(data.findings)
      )
        throw new Error("shape");
      const codes = {};
      for (const finding of data.findings) {
        if (recordCodes.has(finding?.code)) codes[finding.code] = (codes[finding.code] ?? 0) + 1;
      }
      return {
        status: data.status === "SKIP" ? "NOT RUN" : data.status,
        model: data.modelStatus,
        findings: data.findings.length,
        codes,
      };
    } catch {
      return { status: "MISSING", reason: "INVALID_REPORT" };
    }
  }
  if (kind === "steiger") {
    const data = result.report;
    if (!data || !["PASS", "FAIL", "NOT RUN", "ERROR"].includes(data.status))
      return { status: "MISSING", reason: "INVALID_REPORT" };
    return {
      status: data.status === "ERROR" ? "FAIL" : data.status,
      ...(Array.isArray(data.diagnostics) ? { findings: data.diagnostics.length } : {}),
    };
  }
  return { status: "PASS" };
}

const script = (name) => "scripts/migration/" + name + ".cjs";
const tests = (...names) => ({
  name: names.join("+"),
  args: ["--test", ...names.map(script)],
  files: names.map(script),
});
const checks = [
  tests("test-check-fsd", "test-steiger-report"),
  tests("test-check-records", "test-pr-report", "test-ci-report"),
  tests(
    "test-check-apis",
    "test-check-map",
    "test-check-routes",
    "test-check-tests",
    "test-baseline",
  ),
  ...[
    "check-fsd",
    "steiger-report",
    "check-records",
    "check-apis",
    "check-map",
    "check-routes",
    "check-tests",
  ].map((name) => ({
    name,
    args: [script(name)],
    files: [script(name)],
    kind:
      name === "check-fsd"
        ? "fsd"
        : name === "steiger-report"
          ? "steiger"
          : name === "check-records"
            ? "records"
            : "plain",
  })),
];

function collect({
  env = process.env,
  checkout,
  exists = fs.existsSync,
  run = spawnSync,
  root = process.cwd(),
} = {}) {
  const output = { schemaVersion: 1, revisions: revisions(env, checkout), checks: [] };
  for (const check of checks) {
    if (check.kind === "records" && env.GITHUB_EVENT_NAME !== "pull_request") {
      output.checks.push({ name: check.name, status: "NOT RUN", reason: "NO_PR" });
      continue;
    }
    let missing = check.files.some((file) => !exists(path.resolve(root, file)));
    if (
      check.kind === "steiger" &&
      !exists(path.resolve(root, "tools/quality/analyzer/node_modules/steiger/dist/cli.mjs"))
    )
      missing = true;
    if (missing) {
      output.checks.push({ name: check.name, status: "MISSING" });
      continue;
    }
    if (check.kind === "records" && (!env.GITHUB_EVENT_PATH || !exists(env.GITHUB_EVENT_PATH))) {
      output.checks.push({ name: check.name, status: "NOT RUN", reason: "NO_EVENT" });
      continue;
    }
    const args = [...check.args];
    if (check.kind === "records") args.push("--event", env.GITHUB_EVENT_PATH);
    let result;
    try {
      result = run(process.execPath, args, {
        cwd: root,
        env,
        encoding: "utf8",
        timeout: 90000,
        maxBuffer: 16 * 1024 * 1024,
        shell: false,
        stdio: ["ignore", "pipe", "pipe"],
      });
      if (check.kind === "steiger" && result.status === 0) {
        try {
          result.report = JSON.parse(
            fs.readFileSync(path.resolve(root, ".quality-results/steiger.json"), "utf8"),
          );
        } catch {
          result.report = null;
        }
      }
    } catch {
      result = { error: { code: "EXECUTION_ERROR" } };
    }
    output.checks.push({ name: check.name, ...classify(result, check.kind) });
  }
  return output;
}

function render(report) {
  const lines = [
    "## 마이그레이션 CI 보고",
    "",
    "보고 전용이며 기존 게이트를 변경하지 않습니다.",
    "",
    "| 기준 SHA | PR head SHA | checkout SHA |",
    "| --- | --- | --- |",
    "| " +
      [report.revisions.base, report.revisions.head, report.revisions.checkout]
        .map((v) => (v ? "`" + v + "`" : "미확인"))
        .join(" | ") +
      " |",
    "",
    "| 검사 | 상태 | 발견 수 | 모델 |",
    "| --- | --- | ---: | --- |",
  ];
  for (const check of report.checks) {
    // Names and statuses originate in the fixed check list and classifiers, never child text.
    const name = checks.some((item) => item.name === check.name) ? check.name : "UNKNOWN";
    const status = ["PASS", "FAIL", "WARN", "NOT RUN", "MISSING"].includes(check.status)
      ? check.status
      : "MISSING";
    const model =
      check.model === "unverified"
        ? "미확인"
        : check.model === "missing"
          ? "누락"
          : name === "check-records"
            ? "미확인"
            : "—";
    lines.push(
      "| " +
        name +
        " | " +
        status +
        " | " +
        (Number.isSafeInteger(check.findings) ? check.findings : "—") +
        " | " +
        model +
        " |",
    );
  }
  const record = report.checks.find((check) => check.name === "check-records");
  if (record?.codes && Object.keys(record.codes).some((code) => recordCodes.has(code))) {
    lines.push("", "### 기록 검사 발견 코드", "", "| 코드 | 건수 |", "| --- | ---: |");
    for (const code of [...recordCodes].sort()) {
      const count = record.codes[code];
      if (Number.isSafeInteger(count) && count > 0) lines.push("| " + code + " | " + count + " |");
    }
  }
  lines.push(
    "",
    "모델 실행 로그가 없으면 모델 준수 여부는 확인할 수 없습니다. 상세 명령 출력과 PR 본문은 게시하지 않습니다.",
    "",
  );
  return lines.join("\n");
}

function main() {
  let checkout = null;
  try {
    checkout = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    /* Missing checkout evidence remains null. */
  }
  const report = collect({ checkout });
  const output = path.resolve(".quality-results/migration/ci-report.json");
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
  process.stdout.write(render(report));
}
if (require.main === module) main();
module.exports = { revisions, classify, render, collect };
