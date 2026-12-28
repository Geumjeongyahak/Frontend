import { incompatible, type Policy } from "./policy";
import metadata from "./metrics.json";
export type MetricKey = keyof typeof metadata;
export type ScopeKind = "root" | "dir" | "file" | "class" | "fn";
export type Provider = "v8" | "istanbul";
export type CoverageKind = "lines" | "statements" | "functions" | "branches";
export type Status = "measured" | "not_measured" | "not_applicable";
export type Location = {
  path: string;
  startLine?: number;
  startColumn?: number;
  endLine?: number;
  endColumn?: number;
};
export type Metric = {
  status: Status;
  value: number | null;
  tool: string;
  inputs: Record<string, unknown>;
  evidence: unknown[];
  reason: string | null;
  limitations: string[];
};
export type Scope = {
  id: string;
  kind: ScopeKind;
  historyKey: string | null;
  name?: string;
  path?: string;
  paths?: string[];
  location?: Location;
  metrics: Partial<Record<MetricKey, Metric>>;
  coverage?: Record<Provider, Record<CoverageKind, Metric>>;
};
export type SymbolRecord = {
  id: string;
  name: string;
  location: Location;
  owner?: string | null;
  methods?: string[];
  lines?: number;
  parameters?: number;
  nesting?: number;
  controlLocations?: (Location & { kind: string; depth: number })[];
  cc?: number | null;
  cog?: number | null;
};
export type SonarIssue = {
  rule: string;
  component: string;
  message: string;
  textRange?: { startLine: number; endLine: number };
  flows?: {
    locations?: {
      component?: string;
      msg: string;
      textRange: { startLine: number; endLine: number };
    }[];
  }[];
};
export type RawCoverage = {
  path: string;
  statementMap: Record<string, { start: { line: number }; end: { line: number } }>;
  fnMap: Record<string, { name: string; loc: { start: { line: number }; end: { line: number } } }>;
  branchMap: Record<string, { locations: { start: { line: number }; end: { line: number } }[] }>;
  s: Record<string, number>;
  f: Record<string, number>;
  b: Record<string, number[]>;
};
export type Snapshot = {
  schemaVersion: "1.0.0";
  analysis: {
    commit: string | null;
    branch: string | null;
    runId: string | null;
    demo?: boolean;
    mode: "verification" | "analysis";
    browser?: {
      passed: number;
      durationMs: number;
      version: string;
      cases: { title: string; durationMs: number }[];
      visual?: {
        frontendCommit: string;
        backendCommit: string;
        browserVersion: string;
        locale: string;
        timezoneId: string;
        viewport: { width: number; height: number };
        deviceScaleFactor: number;
        mode: "capture-only" | "compare";
        baselineHistoryCommit: string | null;
        screens: {
          name: string;
          status: "captured" | "passed";
          actualSha256: string;
          baselineSha256: string | null;
          maxDiffPixelRatio: number | null;
        }[];
      };
    };
    measuredAt: string;
    generatedAt: string;
    scope: string;
    measurementPolicy: string;
    versions: unknown;
    policy?: Policy;
    repositoryName?: string;
    sonarVersion: string | null;
    sonarProfile: string | null;
    sonarDigests: unknown;
    tools: Record<string, { status: string; reason: string | null }>;
    limitations: string[];
  };
  scopes: Scope[];
  files: { path: string; source?: string; lines?: number; sha256?: string }[];
  functions: SymbolRecord[];
  classes: SymbolRecord[];
  graph: {
    fileEdges: unknown[];
    cycles: string[][];
    calls: unknown[];
    classEdges: unknown[];
    unresolvedCalls: unknown[];
  };
  issues: { typeErrors: unknown[]; lint: unknown[]; unused: unknown[]; sonar: SonarIssue[] };
  sonar: {
    project: Record<string, number>;
    files: Record<string, Record<string, number>>;
    duplicateBlocks: Location[];
    duplicateGroups?: Location[][];
  };
  coverageDetails: Record<Provider, Record<string, RawCoverage>>;
};
function indexSnapshot(s: Snapshot) {
  return {
    scopes: new Map(s.scopes.map((x) => [x.id, x])),
    functions: new Map(s.functions.map((x) => [x.id, x])),
    classes: new Map(s.classes.map((x) => [x.id, x])),
  };
}
const indexes = new WeakMap<Snapshot, ReturnType<typeof indexSnapshot>>();
export function snapshotIndex(s: Snapshot) {
  let index = indexes.get(s);
  if (!index) {
    index = indexSnapshot(s);
    indexes.set(s, index);
  }
  return index;
}

type Movement = {
  from: string;
  to: string;
  kind: string;
  beforePath: string;
  afterPath: string;
  reason: string;
};
export type ReportMetadata = {
  metadataPartial?: boolean;
  originalTitle?: string;
  titleUpdatedAt?: string;
  metadataCheckedAt?: string;
  labels?: string[];
  issues?: number[];
  milestone?: string | null;
  gapBefore?: boolean;
  orderUncertain?: boolean;
  official?: boolean;
  repositoryName?: string;
  continuity?: {
    previousCommit: string;
    links: Movement[];
    candidates: Movement[];
    reason?: string;
  };
  changes?: {
    added: number;
    modified: number;
    deleted: number;
    renamed?: number;
    total?: number;
    measured?: number;
    prTotal?: number;
  };
};
export type Report = ReportMetadata & {
  id: string;
  branch: string;
  pr: number | null;
  title: string;
  commit: string | null;
  date: string;

  fallbackFrom?: string;
  loadCoverage?: (p: Provider) => Promise<Snapshot["coverageDetails"][Provider]>;
  snapshot: Snapshot;
};
export type Point = Pick<Metric, "status" | "value">;
export type HistoryScope = Pick<Scope, "historyKey" | "paths" | "kind"> & {
  metrics: Partial<Record<MetricKey, Point>>;
  coverage?: Record<Provider, Record<CoverageKind, Point>>;
};
export type Summary = {
  schemaVersion: Snapshot["schemaVersion"];
  analysis: Pick<
    Snapshot["analysis"],
    | "mode"
    | "demo"
    | "versions"
    | "policy"
    | "scope"
    | "measurementPolicy"
    | "sonarVersion"
    | "commit"
    | "branch"
  >;
  lookup: (key: string) => HistoryScope | undefined;
};
export type HistoryReport = Omit<Report, "snapshot"> & {
  snapshot: Snapshot | Summary;
  summaryState?: "pending" | "failed";
  loadSummary?: () => Promise<void>;
};
type Registry = {
  baseline?: string;
  repository?: { id: string; name: string };
  metadataStale?: boolean;
  gaps?: { pr: number; branch: string; status: string; runId?: string }[];
};
export type Manifest = Registry & {
  schemaVersion: 1;
  mode: "verification" | "analysis";
  branches: {
    id?: string;
    generation?: number;
    name: string;
    status: "active" | "merged" | "deleted";
    demo?: boolean;
    reports: (ReportMetadata & {
      id: string;
      pr: number | null;
      title: string;
      commit: string | null;
      date: string;
      file: string;
      summaryFile?: string;
      packed?: 1;
      coverageBlocks?: Record<Provider, string>;
      policy?: Policy;
      demoTemplate?: boolean;
    })[];
  }[];
};
export type DataStore = Registry & {
  mode: Manifest["mode"];
  branches: { name: string; status: string; demo?: boolean; reports: HistoryReport[] }[];
  loadBranch?: (name: string) => Promise<HistoryReport[]>;
  loadReport?: (entry: HistoryReport) => Promise<Report>;
};
export const kinds: ScopeKind[] = ["root", "dir", "file", "class", "fn"];
export const kindLabel: Record<ScopeKind, string> = {
  root: "프로젝트",
  dir: "폴더",
  file: "파일",
  class: "클래스",
  fn: "함수",
};
export const coverageLabel: Record<CoverageKind, string> = {
  lines: "라인",
  statements: "구문",
  functions: "함수",
  branches: "분기",
};
export const coverageKinds = Object.keys(coverageLabel) as CoverageKind[];
export const metricKeys = Object.keys(metadata) as MetricKey[];
export const groups: { name: string; keys: MetricKey[] }[] = [
  { name: "복잡도", keys: ["ccMax", "cogMax", "cc", "cog", "nest", "params"] },
  {
    name: "구조 및 응집도",
    keys: ["modularity", "coupling", "density", "lcomMax", "lcom4", "fnDensity"],
  },
  {
    name: "의존성",
    keys: [
      "cycles",
      "fanin",
      "fanout",
      "avgFanout",
      "instability",
      "classFanIn",
      "classFanOut",
      "classInstability",
      "fnFanIn",
      "fnFanOut",
    ],
  },
  {
    name: "규모 및 품질",
    keys: [
      "fileLines",
      "lines",
      "methodCount",
      "dup",
      "unused",
      "typeErrors",
      "lint",
      "lintWarnings",
      "coverage",
    ],
  },
];
export const support: Record<ScopeKind, MetricKey[]> = {
  root: [
    "cycles",
    "ccMax",
    "cogMax",
    "dup",
    "unused",
    "typeErrors",
    "lint",
    "lintWarnings",
    "coverage",
    "lcomMax",
    "avgFanout",
    "density",
    "modularity",
  ],
  dir: [
    "cycles",
    "ccMax",
    "cogMax",
    "dup",
    "unused",
    "typeErrors",
    "lint",
    "lintWarnings",
    "coverage",
    "lcomMax",
    "fanin",
    "fanout",
    "instability",
    "coupling",
    "density",
    "avgFanout",
    "modularity",
  ],
  file: [
    "cycles",
    "ccMax",
    "cogMax",
    "fileLines",
    "dup",
    "unused",
    "typeErrors",
    "lint",
    "lintWarnings",
    "coverage",
    "lcomMax",
    "fanin",
    "fanout",
    "instability",
    "fnDensity",
  ],
  class: [
    "ccMax",
    "cogMax",
    "lcom4",
    "methodCount",
    "classFanIn",
    "classFanOut",
    "classInstability",
  ],
  fn: ["cc", "cog", "lines", "params", "nest", "fnFanIn", "fnFanOut"],
};
const displayOrder = groups.flatMap((group) => group.keys);
export function firstMetric(kind: ScopeKind) {
  return displayOrder.find((key) => support[kind].includes(key))!;
}
export type Def = {
  label: string;
  unit: string;
  target?: number;
  warn?: number;
  direction?: "high" | "low";
  desc: string;
  meaning: string;
  impact: string;
  formula: string[];
  variables: string[][];
  input: string;
  definition: string;
  links: string[][];
  threshold: string;
  thresholdLinks: string[][];
  policy: string;
};
export const defs = metadata as Record<MetricKey, Def>;
export function status(
  m: Point | undefined,
  key: MetricKey,
  thresholds: Pick<Def, "target" | "warn" | "direction"> = defs[key],
) {
  if (!m || m.status !== "measured" || m.value === null) return "neutral";
  const c = thresholds;
  if (c.target === undefined) return "neutral";
  return c.direction === "high"
    ? m.value >= c.target
      ? "good"
      : m.value >= (c.warn ?? c.target)
        ? "warn"
        : "bad"
    : m.value <= c.target
      ? "good"
      : m.value <= (c.warn ?? c.target)
        ? "warn"
        : "bad";
}
export const statusLabel: Record<string, string> = {
  good: "양호",
  warn: "개선 필요",
  bad: "위험",
  neutral: "판정 없음",
};
const standardNumber = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 });
const preciseNumber = new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 3 });
export function num(x: number | null | undefined, key?: MetricKey) {
  return x == null
    ? "—"
    : (key === "modularity" ||
      key === "density" ||
      key === "instability" ||
      key === "fnDensity" ||
      key === "classInstability" ||
      key === "coupling" ||
      key === "avgFanout"
        ? preciseNumber
        : standardNumber
      ).format(x);
}
export const target = (key: MetricKey, c: Def = defs[key]) =>
  c.target === undefined
    ? "고정 목표 없음"
    : (c.direction === "high" ? "≥ " : "≤ ") + num(c.target, key) + c.unit;
export function displayValue(m: Point | undefined, k: MetricKey) {
  return m?.status === "measured"
    ? num(m.value, k) + defs[k].unit
    : m?.status === "not_applicable"
      ? "해당 없음"
      : "미측정";
}
export function metric(
  s: Scope | undefined,
  key: MetricKey,
  p: Provider,
  c: CoverageKind,
): Metric | undefined;
export function metric(
  s: HistoryScope | undefined,
  key: MetricKey,
  p: Provider,
  c: CoverageKind,
): Point | undefined;
export function metric(s: HistoryScope | undefined, key: MetricKey, p: Provider, c: CoverageKind) {
  return key === "coverage" ? s?.coverage?.[p]?.[c] : s?.metrics[key];
}
export const scopeName = (s: Scope) =>
  s.kind === "root"
    ? "프로젝트 전체"
    : s.kind === "fn"
      ? (s.name || "익명 함수") + "()"
      : s.name || s.path?.split("/").at(-1) || s.id;
export const scopePath = (s: Scope) => s.path || s.location?.path || "";
export function byHistory(snap: Snapshot, s: Scope): Scope | undefined;
export function byHistory(snap: Snapshot | Summary, s: HistoryScope): HistoryScope | undefined;
export function byHistory(snap: Snapshot | Summary, s: HistoryScope) {
  if (!s.historyKey) return undefined;
  return "lookup" in snap
    ? snap.lookup(s.historyKey)
    : snap.scopes.find((x) => x.historyKey === s.historyKey);
}
export function validateSnapshot(x: unknown): Snapshot {
  if (!x || typeof x !== "object") throw Error("분석 JSON이 객체가 아닙니다.");
  const s = x as Snapshot;
  if (
    s.schemaVersion !== "1.0.0" ||
    !s.analysis ||
    !Array.isArray(s.scopes) ||
    !Array.isArray(s.files) ||
    !s.scopes.some((x) => x.id === "root")
  )
    throw Error("지원하지 않는 분석 결과 형식입니다.");
  if (new Set(s.scopes.map((sc) => sc.id)).size !== s.scopes.length) throw Error("중복 분석 범위");
  for (const sc of s.scopes) {
    if (!support[sc.kind] || !support[sc.kind].every((k) => sc.metrics[k]))
      throw Error("분석 범위 지표 누락: " + sc.id);
    for (const m of [
      ...Object.values(sc.metrics),
      ...Object.values(sc.coverage ?? {}).flatMap((units) => Object.values(units)),
    ])
      if (
        m?.status === "measured"
          ? !Number.isFinite(m.value)
          : !["not_measured", "not_applicable"].includes(m?.status) ||
            m?.value !== null ||
            !m.reason
      )
        throw Error("측정 상태와 값 불일치: " + sc.id);
  }
  return s;
}
export function compare(
  active: HistoryReport,
  current: HistoryScope,
  key: MetricKey,
  reference: HistoryReport | undefined,
  p: Provider,
  c: CoverageKind,
) {
  if (active.gapBefore || active.orderUncertain || reference?.orderUncertain)
    return { delta: null, reason: "측정 누락 또는 순서 미확인", changed: false };
  if (reference?.summaryState || active.summaryState)
    return { delta: null, reason: "이력 요약 미수신", changed: false };
  if (!reference) return { delta: null, reason: "이전 분석 없음", changed: false };
  const other = byHistory(reference.snapshot, current);
  if (!other)
    return {
      delta: null,
      reason: current.historyKey ? "비교 시점에 해당 범위 없음" : "함수·클래스 식별이 불명확함",
      changed: false,
    };
  const a = metric(current, key, p, c),
    b = metric(other, key, p, c);
  const changed =
    JSON.stringify([...(current.paths || [])].sort()) !==
    JSON.stringify([...(other.paths || [])].sort());
  if (a?.value == null || b?.value == null)
    return {
      delta: null,
      reason:
        a?.status === "not_applicable" || b?.status === "not_applicable"
          ? "비교 대상 해당 없음"
          : "비교 대상 미측정",
      changed,
    };
  const mismatch =
    active.snapshot.schemaVersion !== reference.snapshot.schemaVersion
      ? "보고서 형식 변경"
      : incompatible(active.snapshot.analysis, reference.snapshot.analysis, key, p);
  if (mismatch) return { delta: null, reason: mismatch, changed };
  return {
    delta: a.value - b.value,
    reason: changed ? "파일 구성 변경 · 집계값 비교" : "",
    changed,
  };
}
export const reportLabel = (r: HistoryReport) =>
  r.pr != null
    ? "PR #" + r.pr
    : r.snapshot.analysis.demo
      ? "최초 분석"
      : r.snapshot.analysis.mode === "verification"
        ? "검증 실행"
        : "최초 분석";
export function dateLabel(date: string) {
  const d = new Date(date);
  return Number.isFinite(d.getTime())
    ? new Intl.DateTimeFormat("ko-KR", {
        timeZone: "Asia/Seoul",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(d)
    : date;
}
export function createTree(s: Snapshot) {
  const owners = new Map(s.functions.map((f) => [f.id, f.owner])),
    scopeIds = new Set(s.scopes.map((sc) => sc.id));
  const children = new Map<string, Scope[]>(),
    parents = new Map<string, string>();
  const root = s.scopes.find((x) => x.id === "root")!;
  function parentId(x: Scope) {
    if (x.kind === "root") return null;
    const p = scopePath(x);
    if (x.kind === "dir" || x.kind === "file") {
      const parent = p.split("/").slice(0, -1).join("/");
      return parent ? "dir:" + parent : "root";
    }
    if (x.kind === "fn") {
      const owner = owners.get(x.id);
      if (owner && scopeIds.has(owner)) return owner;
    }
    return "file:" + p;
  }
  for (const x of s.scopes) {
    const id = parentId(x);
    if (id) {
      parents.set(x.id, id);
      if (!children.has(id)) children.set(id, []);
      children.get(id)!.push(x);
    }
  }
  for (const arr of children.values())
    arr.sort(
      (a, b) =>
        kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || scopeName(a).localeCompare(scopeName(b)),
    );
  return { root, children, parents };
}

export function fileLines(file: Snapshot["files"][number]) {
  return file.source !== undefined ? physicalLines(file.source) : file.lines;
}
export function physicalLines(source: string) {
  return source.length
    ? source.replace(/\r\n/g, "\n").split("\n").length - (source.endsWith("\n") ? 1 : 0)
    : 0;
}
export function deltaLabel(key: MetricKey, delta: number | null, hasReference: boolean) {
  return delta === null
    ? hasReference
      ? "비교 불가"
      : "비교 없음"
    : Math.abs(delta) < 1e-10
      ? "변화 없음"
      : (delta > 0 ? "+" : "") + num(delta, key) + (defs[key].unit === "%" ? "%p" : defs[key].unit);
}
export function deltaTone(key: MetricKey, delta: number | null, c: Def = defs[key]) {
  return delta === null || Math.abs(delta) < 1e-10 || c.target === undefined
    ? "neutral"
    : (c.direction === "high" ? delta > 0 : delta < 0)
      ? "good"
      : "bad";
}
export function relatedMetric(k: MetricKey, kind: ScopeKind): MetricKey {
  if (support[kind].includes(k)) return k;
  const alternate: Partial<Record<MetricKey, MetricKey>> =
    kind === "fn"
      ? { ccMax: "cc", cogMax: "cog", fileLines: "lines" }
      : kind === "class"
        ? { lcomMax: "lcom4", cc: "ccMax", cog: "cogMax" }
        : { cc: "ccMax", cog: "cogMax", lcom4: "lcomMax", lines: "fileLines" };
  const next = alternate[k];
  return next && support[kind].includes(next) ? next : firstMetric(kind);
}
export function scopeNavigation(
  request: Scope,
  oldSnapshot: Snapshot,
  targetSnapshot: Snapshot,
  oldExpanded: Set<string>,
  preferred: MetricKey,
) {
  const nextTree = createTree(targetSnapshot),
    oldTree = createTree(oldSnapshot);
  const same = (sc: Scope) =>
    oldSnapshot === targetSnapshot
      ? targetSnapshot.scopes.find((x) => x.id === sc.id)
      : byHistory(targetSnapshot, sc);
  const requested = same(request);
  let desired = requested,
    ancestor: Scope | undefined = request;
  while (!desired && ancestor) {
    const id = oldTree.parents.get(ancestor.id);
    ancestor = oldSnapshot.scopes.find((x) => x.id === id);
    if (ancestor) desired = same(ancestor);
  }
  const found = desired || nextTree.root,
    expanded = new Set<string>();
  for (const id of oldExpanded) {
    const old = oldSnapshot.scopes.find((x) => x.id === id),
      mapped = old ? same(old) : undefined;
    if (mapped && nextTree.children.get(mapped.id)?.length) expanded.add(mapped.id);
  }
  let parent = nextTree.parents.get(found.id);
  while (parent) {
    expanded.add(parent);
    parent = nextTree.parents.get(parent);
  }
  if (nextTree.children.get(found.id)?.length) expanded.add(found.id);
  return {
    scope: found,
    key: relatedMetric(preferred, found.kind),
    expanded,
    fallback: requested
      ? ""
      : scopeName(request) +
        " 범위가 해당 시점에 존재하지 않거나 식별할 수 없어 " +
        scopeName(found) +
        " 범위를 표시합니다.",
  };
}
export function historyPointState(
  report: HistoryReport,
  previous: HistoryReport | undefined,
  view: HistoryReport,
  scope: Scope,
  k: MetricKey,
  p: Provider,
  c: CoverageKind,
) {
  const sc = report.id === view.id ? scope : byHistory(report.snapshot, scope),
    prev = previous ? byHistory(previous.snapshot, scope) : undefined,
    m = metric(sc, k, p, c);
  const lifecycle =
    !scope.historyKey || !previous ? "" : !sc && prev ? "삭제" : sc && !prev ? "생성" : "";
  const state = report.summaryState
    ? report.summaryState === "failed"
      ? "조회 실패"
      : "불러오는 중"
    : !sc
      ? !scope.historyKey
        ? "식별 불가"
        : lifecycle === "삭제"
          ? "삭제"
          : kindLabel[scope.kind] + " 없음"
      : displayValue(m, k);
  return {
    r: report,
    sc,
    m,
    lifecycle: report.summaryState || previous?.summaryState ? "" : lifecycle,
    state,
  };
}
