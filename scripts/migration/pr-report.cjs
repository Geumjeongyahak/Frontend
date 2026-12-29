/* eslint-disable @typescript-eslint/no-require-imports */
const { execFileSync } = require("node:child_process");

const statuses = ["PASS", "FAIL", "NOT RUN", "N/A", "UNKNOWN"];
const validSha = (s) => typeof s === "string" && /^[a-f0-9]{40}$/.test(s);
const validId = (s) => typeof s === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(s);
const list = (x) => (Array.isArray(x) ? x : []);

function summarize(matrix) {
  if (
    !matrix ||
    matrix.schemaVersion !== 1 ||
    !Array.isArray(matrix.scenarios) ||
    !Array.isArray(matrix.businesses) ||
    !Array.isArray(matrix.routes)
  )
    return null;
  const counts = Object.fromEntries(statuses.map((s) => [s, 0]));
  const scenarios = new Map();
  const businesses = new Set(
    list(matrix.businesses)
      .map((b) => b?.id)
      .filter(validId),
  );
  let invalid = 0,
    missingEvidence = 0,
    missingLinks = 0;
  for (const s of matrix.scenarios) {
    if (!validId(s?.id) || scenarios.has(s.id)) {
      invalid++;
      continue;
    }
    let status = statuses.slice(0, 4).includes(s.status) ? s.status : "UNKNOWN";
    if (
      (["PASS", "FAIL"].includes(status) &&
        (!validSha(s.commit) ||
          !list(s.evidence).some((p) => typeof p === "string" && p.trim()))) ||
      (status === "NOT RUN" && (!s.reason || !s.resumeWhen)) ||
      (status === "N/A" && !s.reason)
    ) {
      missingEvidence++;
      status = "UNKNOWN";
    }
    scenarios.set(s.id, status);
    counts[status]++;
    if (status === "UNKNOWN") invalid++;
    if (!businesses.has(s.businessId)) missingLinks++;
  }
  for (const b of matrix.businesses) {
    if (!Array.isArray(b?.scenarioIds) || !b.scenarioIds.length) missingLinks++;
    for (const id of list(b?.scenarioIds)) if (!scenarios.has(id)) missingLinks++;
  }
  for (const r of matrix.routes) {
    if (!Array.isArray(r?.scenarioIds) || !r.scenarioIds.length) missingLinks++;
    for (const id of list(r?.scenarioIds)) if (!scenarios.has(id)) missingLinks++;
  }
  return {
    counts,
    scenarios,
    invalid,
    missingEvidence,
    missingLinks,
    businesses: businesses.size,
    routes: matrix.routes.length,
    unresolved: counts.FAIL + counts["NOT RUN"] + counts.UNKNOWN,
  };
}
function compare(base, head) {
  if (!head) return null;
  const before = base?.scenarios ?? new Map();
  const changes = [];
  let added = 0,
    removed = 0,
    changed = 0;
  for (const [id, after] of head.scenarios) {
    const prior = before.get(id);
    if (!prior) added++;
    else if (prior !== after) changed++;
    if (!prior || prior !== after || ["FAIL", "NOT RUN", "UNKNOWN"].includes(after))
      changes.push({ id, before: prior ?? "없음", after });
  }
  for (const [id, prior] of before)
    if (!head.scenarios.has(id)) {
      removed++;
      changes.push({ id, before: prior, after: "삭제" });
    }
  changes.sort((a, b) => Number(a.before === a.after) - Number(b.before === b.after));
  return { added, removed, changed, changes };
}
function render(baseSha, headSha, base, head, baseState = "available", headState = "available") {
  if (!validSha(baseSha) || !validSha(headSha)) throw new Error("Invalid commit SHA");
  const lines = [
    "## 마이그레이션 검증 요약",
    "",
    "기준 `" + baseSha + "`",
    "",
    "PR `" + headSha + "`",
    "",
    "기록된 상태를 비교합니다. 실행 결과나 병합 조건을 판정하지 않습니다.",
    "",
  ];
  if (!head) return [...lines, "PR 매트릭스 미확인 · " + headState, ""].join("\n");
  if (!base)
    lines.push(
      "기준 매트릭스 미확인 · " + baseState + ". 이전 상태와 변경 건수는 미확인입니다.",
      "",
    );
  lines.push("| 상태 | 기준 | PR |", "| --- | ---: | ---: |");
  for (const s of statuses)
    lines.push("| " + s + " | " + (base?.counts[s] ?? "—") + " | " + head.counts[s] + " |");
  for (const [label, key] of [
    ["업무", "businesses"],
    ["경로", "routes"],
    ["미해결", "unresolved"],
    ["잘못된 항목", "invalid"],
    ["근거 누락", "missingEvidence"],
    ["참조 누락", "missingLinks"],
  ])
    lines.push("| " + label + " | " + (base?.[key] ?? "—") + " | " + head[key] + " |");
  const result = compare(base, head);
  lines.push(
    "",
    base
      ? "신규 " + result.added + " · 삭제 " + result.removed + " · 상태 변경 " + result.changed
      : "PR 미해결 " + head.unresolved,
    "",
    "### 상태 변경 및 미해결",
    "",
  );
  const rows = base
    ? result.changes
    : result.changes.filter((r) => ["FAIL", "NOT RUN", "UNKNOWN"].includes(r.after));
  if (!rows.length) lines.push("표시할 항목 없음", "");
  else {
    lines.push("| 시나리오 | 기준 | PR |", "| --- | --- | --- |");
    for (const row of rows.slice(0, 60))
      lines.push("| `" + row.id + "` | " + (base ? row.before : "—") + " | " + row.after + " |");
    if (rows.length > 60)
      lines.push("", "나머지 " + (rows.length - 60) + "개는 매트릭스에서 확인합니다.");
  }
  return lines.join("\n") + "\n";
}
function readMatrix(sha) {
  if (!validSha(sha)) throw new Error("Invalid commit SHA");
  try {
    execFileSync("git", ["cat-file", "-e", sha + "^{commit}"], { stdio: "ignore" });
  } catch {
    return { data: null, state: "커밋 없음" };
  }
  let raw;
  try {
    raw = execFileSync("git", ["show", sha + ":docs/migration/verification-matrix.json"], {
      encoding: "utf8",
      maxBuffer: 8 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return { data: null, state: "매트릭스 없음 또는 읽기 실패" };
  }
  try {
    const data = summarize(JSON.parse(raw));
    return { data, state: data ? "available" : "형식 불일치" };
  } catch {
    return { data: null, state: "형식 불일치" };
  }
}
if (require.main === module) {
  try {
    const baseSha = process.env.MIGRATION_BASE_SHA,
      headSha = process.env.MIGRATION_HEAD_SHA;
    const base = readMatrix(baseSha),
      head = readMatrix(headSha);
    process.stdout.write(render(baseSha, headSha, base.data, head.data, base.state, head.state));
  } catch {
    process.stdout.write("## 마이그레이션 검증 요약\n\n비교 정보를 확인할 수 없습니다.\n");
  }
}
module.exports = { summarize, compare, render };
