import { useEffect, useMemo, useRef, useState } from "react";
import {
  defs,
  displayValue,
  kindLabel,
  metric,
  num,
  scopeName,
  scopePath,
  status,
  statusLabel,
  target,
  type CoverageKind,
  type Provider,
  type Location,
  type Metric,
  type Report,
  type Scope,
  type MetricKey,
  type Snapshot,
} from "./model";
import { Back, Badge, Icon, Section, Formula } from "./ui";
import { cycleGroups, CycleGraphs } from "./Cycles";
import {
  relationEndpoint,
  rangeLabel,
  relationLabel,
  highlightCodeLine,
  type RelationEvidence,
} from "./Relation";
import { RelationPage, DuplicatePage } from "./RelationPage";
import { buildVariables, VariableOutline, modularityTerms } from "./InputEvidence";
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
const basename = (p: string) => p.split("/").at(-1) || p;
function titleOf(id: string, s: Snapshot) {
  const f = [...s.functions, ...s.classes].find((x) => x.id === id);
  return f ? f.name + (s.functions.includes(f) ? "()" : "") : basename(id);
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
export function collectEvidence(
  m: Metric | undefined,
  key: MetricKey,
  s: Snapshot,
  scope: Scope,
  provider: Provider,
  coverage: CoverageKind,
): Evidence[] {
  if (!m || m.status !== "measured") return [];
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
      const l = locOf(v),
        from = relationEndpoint(v.from, s, l?.path),
        to = relationEndpoint(v.to, s),
        relation = { from, to, location: l, kind: v.kind || "정적 관계" };
      rows.push({
        title: from.title + " → " + to.title,
        description: relationLabel(relation.kind),
        path: l?.path || from.path,
        startLine: l?.startLine,
        endLine: l?.endLine,
        relation,
      });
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
      const f = s.functions.find((x) => x.id === row.id);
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
      const cl = s.classes.find((x) => x.id === id);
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
        const f = s.functions.find((x) => x.id === method);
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
      const f = [...s.functions, ...s.classes].find((x) => x.id === id);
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
export function actualCalculation(m: Metric, key: MetricKey) {
  const q = m.inputs as Record<string, any>;
  const n = m.value;
  if (n === null) return null;
  const f = (v: number) => num(v, key);
  if (key === "coverage") return q.covered + " / " + q.total + " × 100 = " + f(n) + "%";
  if (key === "dup")
    return q.duplicatedLines + " / " + q.totalPhysicalLines + " × 100 ≈ " + f(n) + "%";
  if (key === "density") return q.edges + " / (" + q.files + " × " + (q.files - 1) + ") = " + f(n);
  if (key === "fnDensity")
    return q.edges + " / (" + q.functions + " × " + (q.functions - 1) + ") = " + f(n);
  if (key === "avgFanout") return q.edges + " / " + q.files + " = " + f(n);
  if (key === "instability" || key === "classInstability")
    return q.fanout + " / (" + q.fanin + " + " + q.fanout + ") = " + f(n);
  if (key === "coupling")
    return (
      "(" +
      q.incoming +
      " + " +
      q.outgoing +
      ") / (" +
      q.internal +
      " + " +
      q.incoming +
      " + " +
      q.outgoing +
      ") = " +
      f(n)
    );
  if (key === "ccMax" || key === "cogMax")
    return (
      "max(" +
      ((q.values || []) as { value: number }[])
        .slice(0, 20)
        .map((v) => v.value)
        .join(", ") +
      ((q.values || []).length > 20 ? ", …" : "") +
      ") = " +
      f(n)
    );
  if (key === "lcomMax")
    return (
      "max(" +
      ((q.classes || []) as { groups: number }[])
        .slice(0, 20)
        .map((v) => v.groups)
        .join(", ") +
      ") = " +
      f(n)
    );
  if (key === "cycles" || key === "lcom4") return "|연결 그룹| = " + f(n);
  if (key === "modularity") return "Q = " + f(n) + " (방향성 그래프 탐욕적 병합 결과)";
  return f(n) + defs[key].unit + " · " + m.tool;
}
function Calculation({ m, k }: { m: Metric; k: MetricKey }) {
  const q = m.inputs as Record<string, any>,
    v = m.value!,
    fmt = (n: number) => num(n, k),
    result = fmt(v) + (defs[k].unit === "%" ? "\\%" : ""),
    box = "\\boxed{" + result + "}",
    frac = (a: unknown, b: unknown) => "\\frac{" + a + "}{" + b + "}",
    sum = (values: number[]) =>
      values.length ? values.slice(0, 16).join("+") + (values.length > 16 ? "+\\cdots" : "") : "0";
  let tex = box,
    note = "";
  if (k === "coverage") tex = frac(q.covered, q.total) + "\\times 100\\% = " + box;
  else if (k === "dup") {
    tex = frac(q.duplicatedLines, q.totalPhysicalLines) + "\\times 100\\% \\approx " + box;
    note =
      q.reportedDensity != null
        ? "SonarQube 보고값 · 소수점 반올림 적용"
        : "파일별 Sonar 줄 수의 합계로 계산하고 소수점 첫째 자리로 반올림합니다.";
  } else if (k === "density" || k === "fnDensity") {
    const n = k === "density" ? q.files : q.functions;
    tex = frac(q.edges, n + "\\times(" + n + "-1)") + "\\approx " + box;
  } else if (k === "avgFanout") tex = frac(q.edges, q.files) + "\\approx " + box;
  else if (k === "instability" || k === "classInstability")
    tex = frac(q.fanout, q.fanin + "+" + q.fanout) + "\\approx " + box;
  else if (k === "coupling")
    tex =
      frac(q.incoming + "+" + q.outgoing, q.internal + "+" + q.incoming + "+" + q.outgoing) +
      "\\approx " +
      box;
  else if (k === "ccMax" || k === "cogMax" || k === "lcomMax") {
    const values =
      k === "lcomMax"
        ? ((q.classes || []) as { groups: number }[]).map((x) => x.groups)
        : ((q.values || []) as { value: number }[]).map((x) => x.value);
    values.sort((a, b) => b - a);
    tex =
      "\\max\\left(" +
      values.slice(0, 16).join(",\\,") +
      (values.length > 16 ? ",\\ldots" : "") +
      "\\right) = " +
      box;
    if (values.length > 16)
      note =
        "전체 " +
        values.length +
        "개 입력 중 상위 16개를 표시합니다. 전체 입력값은 변수별 근거에서 확인할 수 있습니다.";
  } else if (k === "unused") {
    const list = m.evidence as { kind: string }[];
    tex =
      ["unused_file", "unused_exports", "unused_types"]
        .map((kind) => list.filter((x) => x.kind === kind).length)
        .join("+") +
      " = " +
      box;
  } else if (["typeErrors", "lint", "lintWarnings"].includes(k)) {
    const counts = new Map<string, number>();
    for (const row of m.evidence as { path: string }[])
      counts.set(row.path, (counts.get(row.path) || 0) + 1);
    tex = sum([...counts.values()]) + " = " + box;
    note = "파일별 발견 건수의 합계입니다.";
  } else if (k === "cc") {
    tex = "1+" + (v - 1) + " = " + box;
    note = "도구 전체 점수로 확인된 증가분 합계이며, 개별 분기의 증가량은 추정하지 않습니다.";
  } else if (k === "cog") {
    tex = "\\mathrm{Cog} = " + box;
    note = "SonarJS가 보고한 총점입니다. 개별 구조 및 중첩 항의 수치는 임의로 분리하지 않습니다.";
  } else if (k === "modularity") {
    const terms = modularityTerms(m),
      n = q.edges;
    if (terms && Math.abs(terms.reduce((a, t) => a + t.term, 0) - v) < 1e-8) {
      tex =
        terms
          .slice(0, 6)
          .map(
            (t) =>
              "\\left(" +
              frac(t.inside, n) +
              "-" +
              frac(t.out + "\\times" + t.incoming, n + "^2") +
              "\\right)",
          )
          .join("+") +
        (terms.length > 6 ? "+\\cdots" : "") +
        "\\approx " +
        box;
      note = terms.length + "개 군집의 내부 간선 및 진출·진입 차수를 합산합니다.";
    } else {
      tex = "Q = " + box;
      note =
        "그래프 분석이 반환한 값입니다. 군집별 중간값을 검증할 수 없는 경우 직접 대입하지 않습니다.";
    }
  } else if (k === "nest") {
    const ds = (m.evidence as { depth?: number }[]).flatMap((x) =>
      typeof x.depth === "number" ? [x.depth] : [],
    );
    tex = ds.length
      ? "\\max(" + ds.slice(0, 16).join(",") + (ds.length > 16 ? ",\\ldots" : "") + ") = " + box
      : box;
    note = "AST에서 측정한 최대 제어 구조 중첩 깊이입니다.";
  } else if (k === "lcom4" || k === "methodCount" || /fanin|fanout/i.test(k)) {
    tex =
      "\\left|\\,\\text{" +
      (k === "lcom4" ? "연결 그룹" : k === "methodCount" ? "메서드" : "고유 참조 대상") +
      "}\\,\\right| = " +
      box;
  } else if (k === "fileLines" || k === "lines") {
    tex = "L = " + box;
    note = "소스 원문의 물리적 줄 수입니다.";
  } else if (k === "params") {
    tex = "P = " + box;
    note = "함수 선언의 실제 AST 매개변수 개수입니다.";
  }
  return (
    <>
      <div className="v1-numeric-math">
        <Formula tex={tex} />
      </div>
      <span className="v1-sr-only">{actualCalculation(m, k)}</span>
      {note && <p className="v1-calculation-note">{note}</p>}
    </>
  );
}
function EvidenceRows({ rows, open }: { rows: Evidence[]; open: (e: Evidence) => void }) {
  const [limit, setLimit] = useState(20);
  return (
    <>
      <div className="v1-evidence-entries">
        {rows.slice(0, limit).map((r, i) => {
          if (r.relation) {
            const { from, to, location } = r.relation;
            const show = (e: React.MouseEvent) => {
              e.stopPropagation();
              open(r);
            };
            return (
              <div
                className="ev-entry ev-edge v1-evidence-row-action v1-relation-row"
                key={i}
                onClick={() => open(r)}
              >
                <button
                  type="button"
                  title={from.path}
                  aria-label={r.title + " 참조 코드 비교 보기"}
                  onClick={show}
                >
                  <span className="v1-relation-endpoint">
                    <Icon name={from.kind} />
                    {from.title}
                  </span>
                  <small>
                    {from.path}
                    {location?.startLine
                      ? " · " + rangeLabel(location.startLine, location.endLine)
                      : ""}
                  </small>
                </button>
                <span className="arrow" aria-hidden="true">
                  →
                </span>
                <button
                  type="button"
                  title={to.path}
                  aria-label={r.title + " 대상 코드 비교 보기"}
                  onClick={show}
                >
                  <span className="v1-relation-endpoint">
                    <Icon name={to.kind} />
                    {to.title}
                  </span>
                  <small>
                    {to.path}
                    {to.declaration?.startLine ? " · " + rangeLabel(to.declaration.startLine) : ""}
                  </small>
                </button>
              </div>
            );
          }
          if (r.duplication)
            return (
              <button
                type="button"
                className="ev-entry ev-entry-action v1-evidence-row-action v1-duplicate-row"
                key={i}
                onClick={() => open(r)}
                aria-label={r.title + " 중복 코드 비교 보기"}
              >
                <span className="ev-entry-text">
                  <span className="ev-entry-title">{r.title}</span>
                  <span className="ev-entry-sub">
                    {r.duplication
                      .map((b) => b.path + " · " + rangeLabel(b.startLine, b.endLine))
                      .join(" / ")}
                  </span>
                </span>
                <span className="ev-entry-val">{r.duplication.length}개 위치</span>
                <span className="ev-jump">
                  <Icon name="right" />
                </span>
              </button>
            );
          const content = (
            <>
              <span className="ev-entry-text">
                <span className="ev-entry-title">{r.title}</span>
                <span className="ev-entry-sub">
                  {[r.path, rangeLabel(r.startLine, r.endLine) || "파일 단위", r.description]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {r.value && <span className="ev-entry-val">{r.value}</span>}
              {r.path && (
                <span className="ev-jump" aria-hidden="true">
                  <Icon name="right" />
                </span>
              )}
            </>
          );
          return r.path ? (
            <button
              type="button"
              className="ev-entry ev-entry-action v1-evidence-row-action"
              aria-label={r.title + " 코드 근거 보기"}
              title="코드 근거 보기"
              key={i}
              onClick={() => open(r)}
            >
              {content}
            </button>
          ) : (
            <div className="ev-entry" key={i}>
              {content}
            </div>
          );
        })}
      </div>
      {rows.length > limit && (
        <button className="v1-more" onClick={() => setLimit((n) => n + 20)}>
          20개 더 보기 · {limit}/{rows.length}
        </button>
      )}
    </>
  );
}
export function EvidencePanel({
  snapshot,
  report,
  scope,
  m,
  keyName,
  provider,
  coverage,
  open,
  select,
}: {
  snapshot: Snapshot;
  report: Report;
  scope: Scope;
  m: Metric | undefined;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  open: (e: Evidence) => void;
  select: (s: Scope) => void;
}) {
  const rows = useMemo(
    () => collectEvidence(m, keyName, snapshot, scope, provider, coverage),
    [snapshot, scope, m, keyName, provider, coverage],
  );
  const variables = useMemo(
    () => buildVariables(m, keyName, snapshot, scope, provider, coverage, rows),
    [m, keyName, snapshot, scope, provider, coverage, rows],
  );
  const cycles = keyName === "cycles" ? cycleGroups(m, snapshot) : [];

  const sonarIssues =
    keyName === "cog" || keyName === "cogMax"
      ? snapshot.issues.sonar.filter(
          (i) =>
            i.rule === "typescript:S3776" &&
            i.textRange &&
            (scope.paths || [scopePath(scope)]).some((p) => i.component.endsWith(":" + p)) &&
            (scope.kind !== "fn" ||
              (i.textRange.startLine >= (scope.location?.startLine || 0) &&
                i.textRange.startLine <= (scope.location?.endLine || Infinity))),
        )
      : [];
  return (
    <>
      <Section title={keyName === "cycles" ? "탐색에 사용된 데이터" : "계산에 사용된 입력값"}>
        {m?.status === "measured" ? (
          variables.length ? (
            <VariableOutline
              variables={variables}
              cycles={keyName === "cycles"}
              renderRows={(items) => <EvidenceRows rows={items} open={open} />}
            />
          ) : (
            <p className="v1-muted">
              도구가 직접 산출한 값입니다. 별도의 중간 계산 입력값을 반환하지 않습니다.
            </p>
          )
        ) : (
          <p className="v1-notice">{m?.reason || "측정 데이터 없음"}</p>
        )}

        {rows.length > 0 && (
          <div className="v1-evidence-list">
            <h4>
              근거 위치 <small>{rows.length}개</small>
            </h4>
            <EvidenceRows rows={rows} open={open} />
          </div>
        )}
        {sonarIssues.length > 0 && (
          <div className="v1-reference">
            <h4>SonarQube 실제 이슈의 세부 증가분</h4>
            <p>
              검증 프로파일의 S3776 이슈가 반환된 함수에만 표시합니다. 이슈가 없는 함수에 증가분을
              추정하지 않습니다.
            </p>
            {sonarIssues.map((i, j) => (
              <div key={j}>
                <b>{i.message}</b>
                {i.flows
                  ?.flatMap((f) => f.locations || [])
                  .map((l, k) => {
                    const path = i.component.slice(i.component.indexOf(":") + 1);
                    return (
                      <button
                        className="v1-flow-row"
                        key={k}
                        onClick={() =>
                          open({
                            title: scope.kind === "fn" ? scopeName(scope) : basename(path),
                            description: l.msg,
                            path,
                            startLine: l.textRange.startLine,
                            endLine: l.textRange.endLine,
                          })
                        }
                      >
                        <span>{rangeLabel(l.textRange.startLine, l.textRange.endLine)}</span>
                        <b>{l.msg}</b>
                        <Icon name="right" />
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section title={keyName === "cycles" ? "탐색 결과" : "수치 대입 및 계산 결과"}>
        {keyName === "cycles" ? (
          <CycleGraphs groups={cycles} m={m} scope={scope} snapshot={snapshot} />
        ) : (
          <div className="v1-result">
            {m?.status === "measured" ? (
              <Calculation m={m} k={keyName} />
            ) : (
              <span>{m?.reason || "미측정"}</span>
            )}
          </div>
        )}
        {m?.limitations.map((l) => (
          <p className="v1-muted" key={l}>
            {l}
          </p>
        ))}
      </Section>
    </>
  );
}
type SourcePageProps = {
  evidence: Evidence;
  report: Report;
  scope: Scope;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  onBack: () => void;
};
export function SourcePage(props: SourcePageProps) {
  return props.evidence.duplication ? (
    <DuplicatePage
      blocks={props.evidence.duplication}
      report={props.report}
      scope={props.scope}
      onBack={props.onBack}
    />
  ) : props.evidence.relation ? (
    <RelationPage
      relation={props.evidence.relation}
      report={props.report}
      scope={props.scope}
      keyName={props.keyName}
      onBack={props.onBack}
    />
  ) : (
    <SingleSourcePage {...props} />
  );
}
function SingleSourcePage({
  evidence,
  report,
  scope,
  keyName,
  provider,
  coverage,
  onBack,
}: SourcePageProps) {
  const snapshot = report.snapshot,
    path = evidence.path || "",
    source = snapshot.files.find((f) => f.path === path)?.source;
  const code = source?.replace(/\r\n/g, "\n").split("\n") || [];
  if (code.at(-1) === "") code.pop();
  const first = evidence.startLine,
    end = evidence.endLine || first;
  const pageRef = useRef<HTMLDivElement>(null),
    codeRef = useRef<HTMLDivElement>(null),
    [expanded, setExpanded] = useState(true);
  const entity =
    snapshot.scopes.find((sc) => sc.id === evidence.scopeId) ||
    snapshot.scopes.find(
      (sc) =>
        sc.kind === "fn" &&
        scopePath(sc) === path &&
        scopeName(sc) === evidence.title &&
        first != null &&
        sc.location?.startLine != null &&
        first >= sc.location.startLine &&
        first <= (sc.location.endLine ?? sc.location.startLine),
    ) ||
    snapshot.scopes.find((sc) => sc.kind === "file" && scopePath(sc) === path);
  const sourceTitle = entity ? scopeName(entity) : path ? basename(path) : evidence.title;
  const kind = entity?.kind || "file",
    metricKey: MetricKey =
      kind === "fn"
        ? keyName === "ccMax"
          ? "cc"
          : keyName === "cogMax"
            ? "cog"
            : keyName
        : kind === "class" && keyName === "lcomMax"
          ? "lcom4"
          : keyName;
  const measured = entity ? metric(entity, metricKey, provider, coverage) : undefined;
  const showValue =
    !!evidence.value ||
    (keyName === "coverage" && kind === "file") ||
    (entity?.id === scope.id && measured?.status === "measured");
  const value =
    showValue &&
    (evidence.value ||
      (measured?.status === "measured" ? displayValue(measured, metricKey) : null));
  const metricLabel =
    metricKey === "coverage"
      ? "테스트 커버리지 · " +
        { lines: "라인", statements: "구문", functions: "함수", branches: "분기" }[coverage]
      : defs[metricKey].label;
  const range = rangeLabel(first, end) || "파일 단위";
  const position = (animate = false) => {
    const page = pageRef.current,
      pane = codeRef.current;
    if (!page || !pane) return;
    const line = pane.querySelector<HTMLElement>(".v1-code-line.highlighted");
    // Keep the file summary visible on entry if the evidence is already on screen.
    if (!animate && !line) return;
    const destination = line || pane.querySelector<HTMLElement>(".v1-code-line") || pane;
    const bounds = destination.getBoundingClientRect(),
      viewport = page.getBoundingClientRect(),
      headerBottom = page.querySelector("header")?.getBoundingClientRect().bottom ?? viewport.top;
    if (!animate && bounds.top >= headerBottom + 8 && bounds.bottom <= viewport.bottom - 12) return;
    page.scrollTo({
      top: Math.max(0, page.scrollTop + bounds.top - headerBottom - 16),
      behavior: animate ? "smooth" : "instant",
    });
  };
  useEffect(() => {
    if (!expanded) return;
    const frame = requestAnimationFrame(() => position());
    return () => cancelAnimationFrame(frame);
  }, [expanded, first, path]);

  return (
    <div ref={pageRef} className="v1-fullpage v1-source-page source-dialog">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <div className="v1-source-title-row">
          <div>
            <h1>
              <Icon name={kind === "dir" ? "folder" : kind === "root" ? "folder" : kind} />
              {sourceTitle}
            </h1>
            {path && path !== sourceTitle && <p>{path}</p>}
          </div>
          <div className="evidence-provenance">
            <div className="evidence-kind">{defs[keyName].label} 근거</div>
            <small>
              {scopePath(scope) || scopeName(scope)} · {report.commit?.slice(0, 7) || "커밋 미수집"}
            </small>
          </div>
        </div>
      </header>
      <main className="v1-page-content">
        <section className="inspector-summary">
          <p className="inspector-description">
            {evidence.title !== sourceTitle && evidence.title !== basename(path)
              ? evidence.title + " · "
              : ""}
            {evidence.description}
          </p>
          {(value || first) && (
            <div className="inspector-facts">
              {value && (
                <div className="inspector-fact inspector-fact--metric">
                  <small>{metricLabel}</small>
                  <div className="inspector-fact-metric-row">
                    <b
                      className={
                        "evidence-measured-value " +
                        (measured?.status === "measured" ? status(measured, metricKey) : "neutral")
                      }
                    >
                      {value}
                    </b>
                    {measured?.status === "measured" && (
                      <Badge
                        state={status(measured, metricKey)}
                        label={statusLabel[status(measured, metricKey)]}
                      />
                    )}
                  </div>
                  {measured?.status === "measured" && defs[metricKey].target !== undefined && (
                    <p className="inspector-fact-target">권장 목표 {target(metricKey)}</p>
                  )}
                </div>
              )}
              {first && (
                <div className="inspector-fact">
                  <small>근거 위치</small>
                  <b>{range}</b>
                </div>
              )}
            </div>
          )}
        </section>
        <Section title="코드 및 측정 정보">
          <section className="inspector-group compact-file-evidence v1-source-group">
            {source !== undefined ? (
              <details className="code-reveal evidence-file-reveal" open={expanded}>
                <summary
                  className="evidence-file-header"
                  onClick={(e) => {
                    e.preventDefault();
                    setExpanded((x) => !x);
                  }}
                  title="파일 코드 펼치기 또는 접기"
                >
                  <span className="evidence-file-icon node-icon node-file">
                    <Icon name="file" />
                  </span>
                  <span className="evidence-file-identity">
                    <b>{basename(path)}</b>
                    {path !== basename(path) && <span className="evidence-file-path">{path}</span>}
                  </span>
                  <span className="evidence-file-meta">
                    <span className="evidence-file-range">
                      <span className={first ? "evidence-line-range" : "context-line-range"}>
                        {first ? range + " · 근거 위치" : "파일 전체 원문"}
                      </span>
                      <span className="context-line-range">{code.length}줄</span>
                    </span>
                  </span>
                  <span className="ev-chevron" aria-hidden="true">
                    <Icon name="right" />
                  </span>
                </summary>
                {expanded && (
                  <div className="code-content">
                    <div className="source-box">
                      <div
                        ref={codeRef}
                        className="source-code v1-source-code"
                        tabIndex={0}
                        aria-label={path + " 전체 코드"}
                      >
                        {code.map((line, i) => (
                          <div
                            className={
                              "v1-code-line" +
                              (first && i + 1 >= first && i + 1 <= (end || first)
                                ? " highlighted"
                                : "")
                            }
                            key={i}
                          >
                            <span>{i + 1}</span>
                            <code>{highlightCodeLine(line)}</code>
                          </div>
                        ))}
                      </div>
                      <div className="source-footer">
                        <button className="source-jump" onClick={() => position(true)}>
                          {first ? "근거 위치로 이동" : "시작 위치로 이동"}
                        </button>
                      </div>
                    </div>
                    <p className="source-note">
                      <i />
                      <span>
                        {first
                          ? "강조된 줄은 측정 근거이며 나머지는 전체 원문의 문맥입니다."
                          : "별도 강조 위치 없이 해당 시점에 수집된 파일 원문을 표시합니다."}
                      </span>
                    </p>
                  </div>
                )}
              </details>
            ) : (
              <div className="evidence-file-header evidence-file-unavailable">
                <span className="evidence-file-icon">
                  <Icon name="file" />
                </span>
                <span className="evidence-file-identity">
                  <b>{basename(path)}</b>
                  <span className="evidence-file-path">{path}</span>
                </span>
                <span className="evidence-file-meta">
                  {report.snapshot.analysis.mode === "analysis"
                    ? "공개 보고서에서 원문 제외"
                    : "원문 미수집"}
                </span>
              </div>
            )}
          </section>
        </Section>
      </main>
    </div>
  );
}
