/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS tests. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");
const { inspect, requiredDocs, safeFile } = require("./check-records.cjs");

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "migration-records-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
  };
  git("init", "-q");
  const write = (file, content) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), content);
  };
  const doc = "docs/architecture/rules.md";
  const phase = "docs/migration/phases/P2.md";
  const task = "docs/migration/tasks/P2-03.md";
  const header = "---\nrequired_docs:\n  - " + doc + "\n---\n";
  write(doc, "# Rules\n");
  write(phase, header);
  write(task, header);
  git("add", ".");
  const hash = crypto.createHash("sha256").update("# Rules\n").digest("hex");
  const body = [
    "## 목적과 범위\n검사 추가",
    "## 코드 변경\n검사기 추가",
    "## 참조 문서와 적용 규칙\n" + doc + " @ sha256:" + hash + " 공개 API 규칙 적용",
    "## 검증\n테스트 통과",
    "## 리뷰와 남은 작업\n자체 검토",
    "## 모델 실행 기록\nTester: GPT-6 Luna High\n상향 전환 없음\n실제 모델 및 추론 수준 미확인, 로그 미제공\n사용량 미확인\n증거 https://example.test/run/1",
    "## 의존성 및 관련 이슈\n변경 없음",
  ].join("\n\n");
  return { root, doc, task, body, event: { pull_request: { title: "[P2-03] 검사 추가", body } } };
}

test("accepts complete records with explicitly unverified execution", () => {
  const f = fixture();
  try {
    const result = inspect(f.event, f.root);
    assert.equal(result.status, "PASS", JSON.stringify(result.findings));
    assert.equal(result.modelStatus, "unverified");
    assert.deepEqual(result.requiredDocs, [f.doc]);
    assert.equal(inspect({}, f.root).status, "SKIP");
    assert.deepEqual(requiredDocs("---\nrequired_docs:\n  - a.md\n---\n"), ["a.md"]);
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});

test("reports missing sections, documents, versions and unsafe paths", () => {
  const f = fixture();
  try {
    f.event.pull_request.body = "## 목적과 범위\n- 목적\n";
    const result = inspect(f.event, f.root);
    assert.equal(result.status, "WARN");
    assert.ok(result.findings.some((x) => x.code === "SECTION"));
    assert.ok(result.findings.some((x) => x.code === "VERSION"));
    assert.equal(safeFile(f.root, "../outside.md"), false);
    fs.unlinkSync(path.join(f.root, f.task));
    assert.ok(inspect(f.event, f.root).findings.some((x) => x.code === "FILE"));
    assert.equal(inspect({ pull_request: { title: "fix", body: "" } }, f.root).status, "WARN");
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});

test("reports policy mismatch and does not execute event text", () => {
  const f = fixture();
  try {
    f.event.pull_request.body =
      f.body
        .replace("Tester: GPT-6 Luna High", "Tester: GPT-6.3 Astra High")
        .replace("상향 전환 없음", "전환 없음") + "\n$(touch unexpected)";
    const result = inspect(f.event, f.root);
    assert.ok(result.findings.some((x) => x.code === "MODEL_POLICY"));
    assert.equal(fs.existsSync(path.join(f.root, "unexpected")), false);
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});

test("rejects stale document hashes and reports absent model evidence", () => {
  const f = fixture();
  try {
    fs.writeFileSync(path.join(f.root, f.doc), "# Changed\n");
    f.event.pull_request.body = f.body.replace("실제 모델 및 추론 수준 미확인, 로그 미제공", "");
    const result = inspect(f.event, f.root);
    assert.ok(result.findings.some((x) => x.code === "VERSION"));
    assert.equal(result.modelStatus, "missing");
  } finally {
    fs.rmSync(f.root, { recursive: true, force: true });
  }
});
