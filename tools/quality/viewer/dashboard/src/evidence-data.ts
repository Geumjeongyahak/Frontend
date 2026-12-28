import {
  num,
  scopePath,
  snapshotIndex,
  type Snapshot,
  type Scope,
  type CoverageKind,
  type Provider,
  type Metric,
  type MetricKey,
  type Location,
} from "./model";
import { relationEndpoint, relationLabel, type RelationEvidence } from "./Relation";
export type Edge = { from: string; to: string; location?: Location; kind?: string };
export function relationRow(s: Snapshot, e: Edge): Evidence {
  const from = relationEndpoint(e.from, s, e.location?.path),
    to = relationEndpoint(e.to, s);
  return {
    title: from.title + " → " + to.title,
    description: relationLabel(e.kind || "정적 관계"),
    path: e.location?.path || from.path,
    startLine: e.location?.startLine,
    endLine: e.location?.endLine,
    relation: { from, to, location: e.location, kind: e.kind || "정적 관계" },
  };
}
export type Evidence = {
  title: string;
  description: string;
  path?: string;
  startLine?: number;
  endLine?: number;
  scopeId?: string;
  value?: string;
  kind?: string;
  relation?: RelationEvidence;
  duplication?: Location[];
};
type Obj = Record<string, any>;
const record = (x: unknown): Obj => (x && typeof x === "object" ? (x as Obj) : {});
export const basename = (p: string) => p.split("/").at(-1) || p;
function titleOf(id: string, s: Snapshot) {
  const { functions, classes } = snapshotIndex(s);
  const f = functions.get(id);
  return f ? f.name + "()" : (classes.get(id)?.name ?? basename(id));
}
function locOf(x: Obj): Location | undefined {
  const l = record(x.location || x);
  return typeof l.path === "string" ? (l as Location) : undefined;
}
function locationRow(
  l: Location,
  title: string,
  description: string,
  extras: Partial<Evidence> = {},
): Evidence {
  return {
    path: l.path,
    startLine: l.startLine,
    endLine: l.endLine,
    title,
    description,
    ...extras,
  };
}
// Diagnostic and detail panels read the same immutable selection. Keep only one
// selection per snapshot so browsing many files does not retain every list.
const lastEvidence = new WeakMap<
  Snapshot,
  {
    m: Metric;
    key: MetricKey;
    scope: Scope;
    provider: Provider;
    coverage: CoverageKind;
    rows: Evidence[];
  }
>();
export function collectEvidence(
  m: Metric | undefined,
  key: MetricKey,
  s: Snapshot,
  scope: Scope,
  provider: Provider,
  coverage: CoverageKind,
): Evidence[] {
  if (!m || m.status !== "measured") return [];
  const cached = lastEvidence.get(s);
  if (
    cached?.m === m &&
    cached.key === key &&
    cached.scope === scope &&
    cached.provider === provider &&
    cached.coverage === coverage
  )
    return cached.rows;
  const rows = buildEvidence(m, key, s, scope, provider, coverage);
  lastEvidence.set(s, { m, key, scope, provider, coverage, rows });
  return rows;
}
function buildEvidence(
  m: Metric,
  key: MetricKey,
  s: Snapshot,
  scope: Scope,
  provider: Provider,
  coverage: CoverageKind,
): Evidence[] {
  const rows: Evidence[] = [];
  const scopeFiles = new Set(scope.paths || [scopePath(scope)]);
  const add = (x: unknown) => {
    const v = record(x);
    if (Array.isArray(x)) {
      x.forEach(add);
      return;
    }
    if (typeof v.from === "string" && typeof v.to === "string") {
      // LCOM links are undirected aggregates: show the actual calls or field locations, not an invented directional reference.
      if (Array.isArray(v.sharedFields) || Array.isArray(v.calls)) {
        for (const field of v.sharedFields || []) {
          const l = locOf(field);
          if (l) rows.push(locationRow(l, field.name, "공유 인스턴스 필드"));
        }
        if (v.calls) add(v.calls);
        return;
      }
      rows.push(relationRow(s, { from: v.from, to: v.to, kind: v.kind, location: locOf(v) }));
      return;
    }
    if (v.groups && Array.isArray(v.groups)) {
      if (v.links) add(v.links);
      return;
    }
    const l = locOf(v);
    if (l) {
      const title = v.name || v.ruleId || v.kind || v.rule || basename(l.path);
      let text = v.message || v.reason || (v.startLine ? "코드 근거" : "파일 단위 측정");
      if (v.total !== undefined && v.covered !== undefined)
        text = v.covered + " / " + v.total + " 실행";
      if (typeof v.depth === "number") text = "중첩 깊이 " + v.depth;
      rows.push(
        locationRow(l, title, text, {
          kind: v.kind,
          value:
            v.total !== undefined && v.covered !== undefined
              ? v.total
                ? num((100 * v.covered) / v.total, "coverage") + "%"
                : "해당 없음"
              : typeof v.depth === "number"
                ? String(v.depth)
                : undefined,
        }),
      );
    }
  };
  if (key === "dup" && s.sonar.duplicateGroups?.length) {
    s.sonar.duplicateGroups.forEach((blocks, i) => {
      if (blocks.some((b) => scopeFiles.has(b.path))) {
        const first = blocks.find((b) => scopeFiles.has(b.path))!;
        rows.push({
          title: "중복 그룹 " + (i + 1),
          description: blocks.length + "개 중복 위치 · SonarQube",
          path: first.path,
          startLine: first.startLine,
          endLine: first.endLine,
          duplication: blocks,
        });
      }
    });
    for (const e of m.evidence) {
      const l = locOf(record(e));
      if (
        l &&
        !rows.some((r) =>
          r.duplication?.some(
            (b) => b.path === l.path && b.startLine === l.startLine && b.endLine === l.endLine,
          ),
        )
      )
        add(e);
    }
  } else for (const e of m.evidence) add(e);
  if (key === "cc" || key === "cog")
    for (const row of rows) {
      row.scopeId = scope.id;
      row.value = String(m.value);
    }

  if (key === "ccMax" || key === "cogMax") {
    const list = m.inputs.values as { id: string; value: number }[] | undefined;
    for (const row of list || []) {
      const f = snapshotIndex(s).functions.get(row.id);
      if (f)
        rows.push(
          locationRow(f.location, f.name + "()", "함수별 실제 측정 입력값", {
            scopeId: f.id,
            value: String(row.value),
          }),
        );
    }
  }
  if (key === "methodCount" || key === "lcom4" || key === "lcomMax") {
    const ids =
      key === "lcomMax"
        ? ((m.inputs.classes as { id: string; groups: number }[]) || []).map((x) => x.id)
        : [scope.id];
    for (const id of ids) {
      const cl = snapshotIndex(s).classes.get(id);
      if (cl)
        rows.push(
          locationRow(cl.location, cl.name, "클래스 연결 그룹", {
            scopeId: id,
            value:
              key === "lcomMax"
                ? String(
                    (m.inputs.classes as { id: string; groups: number }[]).find((x) => x.id === id)
                      ?.groups,
                  )
                : undefined,
          }),
        );
      for (const method of cl?.methods || []) {
        const f = snapshotIndex(s).functions.get(method);
        if (f)
          rows.push(
            locationRow(f.location, f.name + "()", "연결 그룹의 메서드", { scopeId: f.id }),
          );
      }
    }
  }
  if (
    key === "fanin" ||
    key === "fanout" ||
    key === "fnFanIn" ||
    key === "fnFanOut" ||
    key === "classFanIn" ||
    key === "classFanOut"
  ) {
    for (const id of (m.inputs.ids as string[]) || []) {
      if (rows.some((r) => r.relation && (r.relation.from.id === id || r.relation.to.id === id)))
        continue;
      const f = snapshotIndex(s).functions.get(id) ?? snapshotIndex(s).classes.get(id);
      if (f) rows.push(locationRow(f.location, titleOf(id, s), "참조 대상", { scopeId: id }));
      else if (s.files.some((f) => f.path === id))
        rows.push({
          title: basename(id),
          description: "참조 파일",
          path: id,
          scopeId: "file:" + id,
        });
    }
  }
  if (key === "coverage") {
    for (const p of scopeFiles) {
      const c = s.coverageDetails[provider]?.[p];
      if (!c) continue;
      const hits: Evidence[] = [];
      const push = (start: number, end: number, name: string) =>
        hits.push({
          path: p,
          title: name,
          description:
            "미실행 " +
            (coverage === "branches"
              ? "분기"
              : coverage === "functions"
                ? "함수"
                : coverage === "statements"
                  ? "구문"
                  : "라인"),
          startLine: start,
          endLine: end,
        });
      if (coverage === "lines") {
        const lines = new Map<number, number>();
        for (const [id, l] of Object.entries(c.statementMap))
          lines.set(l.start.line, Math.max(lines.get(l.start.line) || 0, c.s[id] || 0));
        for (const [line, h] of lines) if (!h) push(line, line, basename(p));
      }
      if (coverage === "statements")
        for (const [id, l] of Object.entries(c.statementMap))
          if (!c.s[id]) push(l.start.line, l.end.line, basename(p));
      if (coverage === "functions")
        for (const [id, l] of Object.entries(c.fnMap))
          if (!c.f[id]) push(l.loc.start.line, l.loc.end.line, l.name + "()");
      if (coverage === "branches")
        for (const [id, b] of Object.entries(c.branchMap))
          b.locations.forEach((l, i) => {
            if (!c.b[id]?.[i]) push(l.start.line, l.end.line, basename(p) + " · 분기 " + (i + 1));
          });
      rows.push(...hits);
    }
  }
  return [
    ...new Map(
      rows.map((e) => [
        JSON.stringify([
          e.path,
          e.startLine,
          e.endLine,
          e.title,
          e.description,
          e.relation?.from.id,
          e.relation?.to.id,
          e.relation?.location?.startColumn,
          e.relation?.location?.endColumn,
          e.duplication,
        ]),
        e,
      ]),
    ).values(),
  ];
}
