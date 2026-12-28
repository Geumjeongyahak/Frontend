import { useState, type ReactNode } from "react";
import {
  defs,
  num,
  scopePath,
  scopeName,
  fileLines,
  type Metric,
  type MetricKey,
  type Scope,
  type Snapshot,
  type Provider,
  type CoverageKind,
  type Location,
  snapshotIndex,
} from "./model";
import { Icon, Formula } from "./ui";
import { relationEndpoint, relationLabel } from "./Relation";
import type { Evidence } from "./Evidence";

type Group = { title: string; value?: string; rows: Evidence[]; note?: string };
type Variable = {
  symbol: string;
  label: string;
  value: string;
  rows: Evidence[];
  groups?: Group[];
  note?: string;
  missing?: boolean;
};
type Edge = { from: string; to: string; location?: Location; kind?: string };
const basename = (p: string) => p.split("/").at(-1) || p;
const count = (n: unknown, unit = "개") => (typeof n === "number" ? num(n) + unit : "미수집");
const castEdges = (items: unknown[]) =>
  items.filter(
    (x): x is Edge =>
      !!x &&
      typeof x === "object" &&
      "from" in x &&
      "to" in x &&
      typeof x.from === "string" &&
      typeof x.to === "string",
  );
const uniqueEdges = (items: Edge[]) => [
  ...new Map(items.map((e) => [JSON.stringify([e.from, e.to]), e])).values(),
];
export function modularityTerms(m: Metric) {
  const groups = (m.inputs.groups || []) as string[][],
    edges = uniqueEdges(castEdges(m.evidence).filter((e) => e.from !== e.to)),
    n = m.inputs.edges;
  if (typeof n !== "number" || !n || edges.length !== n) return null;
  return groups.map((files, i) => {
    const ids = new Set(files),
      inside = edges.filter((e) => ids.has(e.from) && ids.has(e.to)).length,
      out = edges.filter((e) => ids.has(e.from)).length,
      incoming = edges.filter((e) => ids.has(e.to)).length;
    return { i, files, inside, out, incoming, term: inside / n - (out * incoming) / (n * n) };
  });
}
export function coverageUnits(s: Snapshot, p: Provider, k: CoverageKind, path: string) {
  const data = s.coverageDetails[p]?.[path];
  if (!data) return null;
  const units: { hit: number; row: Evidence }[] = [];
  const add = (hit: number, startLine: number, endLine: number, title: string) =>
    units.push({
      hit,
      row: {
        title,
        path,
        startLine,
        endLine,
        description: hit > 0 ? "실행 " + num(hit) + "회" : "미실행",
      },
    });
  if (k === "lines") {
    const lines = new Map<number, number>();
    for (const [id, l] of Object.entries(data.statementMap))
      lines.set(l.start.line, Math.max(lines.get(l.start.line) || 0, data.s[id] || 0));
    for (const [line, hit] of [...lines].sort((a, b) => a[0] - b[0]))
      add(hit, line, line, "라인 " + line);
  }
  if (k === "statements")
    for (const [id, l] of Object.entries(data.statementMap))
      add(data.s[id] || 0, l.start.line, l.end.line, "구문 " + id);
  if (k === "functions")
    for (const [id, l] of Object.entries(data.fnMap))
      add(data.f[id] || 0, l.loc.start.line, l.loc.end.line, l.name + "()");
  if (k === "branches")
    for (const [id, b] of Object.entries(data.branchMap))
      b.locations.forEach((l, i) =>
        add(data.b[id]?.[i] || 0, l.start.line, l.end.line, "분기 " + id + " · " + (i + 1)),
      );
  return units;
}
export function buildVariables(
  m: Metric | undefined,
  k: MetricKey,
  s: Snapshot,
  scope: Scope,
  p: Provider,
  c: CoverageKind,
  rows: Evidence[],
): Variable[] {
  if (!m || m.status !== "measured") return [];
  const q = m.inputs as Record<string, any>,
    v = m.value!,
    paths = scope.paths || [scopePath(scope)],
    files = new Set(paths),
    ids = new Set(scope.kind === "fn" || scope.kind === "class" ? [scope.id] : paths);
  const variables: Variable[] = [];
  const push = (
    symbol: string,
    label: string,
    value: string,
    items: Evidence[] = [],
    note?: string,
    groups?: Group[],
    missing = false,
  ) => variables.push({ symbol, label, value, rows: items, note, groups, missing });
  const missing = (symbol: string, label: string, note: string) =>
    push(symbol, label, "미수집", [], note, undefined, true);
  const file = (path: string, description = "선택 범위 파일", value?: string): Evidence => ({
    title: basename(path),
    path,
    description,
    value,
    scopeId: "file:" + path,
  });
  const entity = (id: string, description = "분석 대상", value?: string): Evidence => {
    const { functions, classes, scopes } = snapshotIndex(s);
    const symbol = functions.get(id) ?? classes.get(id),
      sc = scopes.get(id);
    return symbol
      ? {
          title: sc ? scopeName(sc) : symbol.name,
          path: symbol.location.path,
          startLine: symbol.location.startLine,
          endLine: symbol.location.endLine,
          scopeId: id,
          description,
          value,
        }
      : file(id, description, value);
  };
  const edge = (e: Edge): Evidence => {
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
  };
  const edges = castEdges(m.evidence);
  const fileIndex = new Map(s.files.map((f) => [f.path, f]));
  const fileList = paths.map((p) => {
    const f = fileIndex.get(p);
    return file(
      p,
      f && (f.source !== undefined || s.analysis.mode === "analysis") ? "소스 원문" : "파일 위치",
      f ? count(fileLines(f), "줄") : undefined,
    );
  });
  const nestedByFile = (items: Evidence[]) =>
    paths
      .filter((path) => items.some((r) => r.path === path))
      .map((path) => {
        const list = items.filter((r) => r.path === path);
        return { title: basename(path), value: count(list.length), rows: list };
      });
  const fan = (symbol: string, label: string, value: number, side: "from" | "to", list: Edge[]) => {
    const unique = [...new Set(list.map((e) => e[side]))];
    const groups = unique.map((id) => ({
      title: entity(id).title,
      value: count(list.filter((e) => e[side] === id).length, "개 관계"),
      rows: list.filter((e) => e[side] === id).map(edge),
    }));
    push(
      symbol,
      label,
      count(value),
      [],
      unique.length === value
        ? "서로 다른 참조 대상만 한 번씩 집계합니다."
        : "수집된 관계와 수치의 근거 범위가 다릅니다.",
      groups,
    );
  };
  if (k === "cycles") {
    const groups = (q.groups || []) as string[][];
    push("S", "선택 범위의 파일 집합", count(paths.length), fileList);
    const all = castEdges(s.graph.fileEdges);
    push(
      "G",
      "프로젝트 파일 의존 그래프",
      count(all.length, "개 간선"),
      [],
      "프로젝트 전체의 실제 직접 참조 관계입니다.",
      [...new Set(all.map((e) => e.from))].map((from) => ({
        title: basename(from),
        value: count(all.filter((e) => e.from === from).length),
        rows: all.filter((e) => e.from === from).map(edge),
      })),
    );
    push(
      "N_{\\mathrm{cyc}}",
      "선택 범위와 겹치는 순환 그룹",
      count(v, "개 그룹"),
      [],
      undefined,
      groups.map((g, i) => ({
        title: "그룹 " + (i + 1),
        value: count(g.length, "개 파일"),
        rows: [
          ...g.map((p) => file(p, "순환 그룹 구성 파일")),
          ...edges.filter((e) => g.includes(e.from) && g.includes(e.to)).map(edge),
        ],
      })),
    );
  } else if (k === "ccMax" || k === "cogMax") {
    const values = (q.values || []) as { id: string; value: number }[],
      sorted = [...values].sort((a, b) => b.value - a.value);
    push(
      "F",
      "선택 범위의 측정된 함수 집합",
      count(values.length),
      values.map((x) => entity(x.id, "실제 측정 함수")),
    );
    push(
      k === "ccMax" ? "CC(f)" : "\\mathrm{Cog}(f)",
      "함수별 복잡도",
      count(values.length, "개 함수"),
      sorted.map((x) => entity(x.id, "도구 반환 점수", num(x.value, k))),
    );
    if (k === "ccMax")
      missing(
        "B_{\\mathrm{ESLint}}",
        "개별 복잡도 증가 이벤트",
        "ESLint는 함수 전체 점수와 위치를 반환합니다. 분기별 증가 위치는 수집하지 않았습니다.",
      );
  } else if (k === "cc" || k === "cog") {
    push(
      k === "cc" ? "CC(f)" : "\\mathrm{Cog}(f)",
      "검사 도구가 보고한 함수 점수",
      num(v, k),
      rows,
      "도구가 반환한 측정값과 위치입니다.",
    );
    if (k === "cc")
      push(
        "B_{\\mathrm{ESLint}}",
        "기본값을 제외한 증가분 합계",
        num(v - 1),
        [],
        "전체 점수에서 기본값 1을 뺀 합계입니다. 개별 분기의 증가 위치는 미수집입니다.",
      );
    else {
      missing(
        "\\Delta_{\\mathrm{structure},i}",
        "개별 구조별 증가분",
        "SonarJS의 함수별 총점 이외의 증가분은 이 검사에서 수집하지 않습니다. 별도 SonarQube 이슈 정보는 아래에서 확인할 수 있습니다.",
      );
      missing(
        "\\Delta_{\\mathrm{nesting},j}",
        "개별 중첩 증가분",
        "총점에서 임의로 분리하지 않습니다.",
      );
    }
  } else if (k === "coverage") {
    const summaries = m.evidence as { path: string; covered: number; total: number }[];
    for (const [symbol, label, mode, amount] of [
      ["N_{\\mathrm{hit}}", "실행된 측정 항목", "hit", q.covered],
      ["N_{\\mathrm{total}}", "전체 측정 대상", "all", q.total],
      ["N_{\\mathrm{miss}}", "미실행 측정 항목", "miss", q.total - q.covered],
    ] as const) {
      const groups = summaries.map((f) => {
        const units = coverageUnits(s, p, c, f.path),
          expected = mode === "hit" ? f.covered : mode === "miss" ? f.total - f.covered : f.total,
          items = units
            ?.filter((x) => mode === "all" || (mode === "hit" ? x.hit > 0 : x.hit === 0))
            .map((x) => x.row);
        return {
          title: basename(f.path),
          value: count(expected),
          rows:
            items?.length === expected ? items : [file(f.path, "커버리지 보고값", count(expected))],
          note:
            items?.length === expected
              ? undefined
              : "세부 위치가 보고값과 일치하지 않거나 미수집되어 파일 보고값만 표시합니다.",
        };
      });
      push(
        symbol,
        label,
        count(amount),
        [],
        "파일별 항목 수를 합산하며 비율을 단순 평균하지 않습니다.",
        groups,
      );
    }
  } else if (k === "dup") {
    const own = s.sonar.duplicateGroups?.filter((g) => g.some((b) => files.has(b.path))) || [];
    const groups = paths
      .filter((p) => Number.isFinite(s.sonar.files[p]?.duplicated_lines))
      .map((path) => ({
        title: basename(path),
        value: count(s.sonar.files[path].duplicated_lines, "줄"),
        rows: own
          .filter((g) => g.some((b) => b.path === path))
          .map(
            (blocks, i): Evidence => ({
              title: "중복 코드 그룹",
              description: count(blocks.length, "개 위치"),
              path,
              duplication: blocks,
            }),
          ),
        note: s.sonar.duplicateGroups
          ? undefined
          : "이 분석에서는 중복 그룹 관계가 수집되지 않았습니다.",
      }));
    push(
      "\\sum_f L_{\\mathrm{dup},f}",
      "범위 내 중복 줄 수",
      count(q.duplicatedLines, "줄"),
      [],
      "Sonar 보고값이며 같은 줄을 중복 집계하지 않습니다.",
      groups,
    );
    push(
      "\\sum_f L_{\\mathrm{total},f}",
      "범위 내 전체 물리적 줄 수 (Sonar)",
      count(q.totalPhysicalLines, "줄"),
      paths
        .filter((p) => Number.isFinite(s.sonar.files[p]?.lines))
        .map((p) => file(p, "Sonar lines", count(s.sonar.files[p].lines, "줄"))),
      "Sonar의 lines 지표를 사용합니다. 소스 원문의 줄 수와 구분합니다.",
    );
  } else if (k === "unused") {
    for (const [kind, symbol, label] of [
      ["unused_file", "F_u", "미사용 파일"],
      ["unused_exports", "E_u", "미사용 export"],
      ["unused_types", "T_u", "미사용 타입"],
    ]) {
      const list = rows.filter((r) => r.kind === kind);
      push(symbol, label, count(list.length, "건"), list);
    }
  } else if (["typeErrors", "lint", "lintWarnings"].includes(k)) {
    push("F", "선택 범위의 파일 집합", count(paths.length), fileList);
    push(
      k === "typeErrors" ? "T_f" : k === "lint" ? "e_f" : "W_f",
      "파일별 발견 건수",
      count(v, "건"),
      [],
      undefined,
      nestedByFile(rows),
    );
  } else if (k === "lcom4" || k === "lcomMax" || k === "methodCount") {
    const classes =
      k === "lcomMax"
        ? ((q.classes || []) as { id: string; groups: number }[])
        : [{ id: scope.id, groups: v }];
    if (k === "lcomMax")
      push(
        "C",
        "분석 가능한 클래스 집합",
        count(classes.length),
        classes.map((x) => entity(x.id, "클래스 연결 그룹 수", count(x.groups))),
      );
    const classGroups = classes.map((x) => {
      const sc = snapshotIndex(s).scopes.get(x.id),
        methods = (sc?.metrics.methodCount?.inputs.methods || []) as string[],
        groups = (sc?.metrics.lcom4?.inputs.groups || []) as string[][];
      return { sc, methods, groups };
    });
    if (k === "methodCount" || k === "lcom4")
      push(
        k === "methodCount" ? "\\mathrm{methods}" : "G_{\\mathrm{method}}",
        "선택 클래스의 메서드 집합",
        count(classGroups[0]?.methods.length),
        classGroups[0]?.methods.map((id) => entity(id, "분석 대상 메서드")) || [],
        k === "lcom4" ? "공유 인스턴스 필드와 직접 호출을 수집하여 연결합니다." : undefined,
      );
    if (k !== "methodCount")
      push(
        k === "lcomMax" ? "\\mathrm{LCOM4}(c)" : "\\operatorname{CC}(G_{\\mathrm{method}})",
        "메서드 연결 그룹",
        k === "lcomMax" ? count(classes.length, "개 클래스") : count(v, "개 그룹"),
        [],
        undefined,
        classGroups.flatMap(({ sc, groups }) =>
          groups.map((g, i) => ({
            title: (sc ? scopeName(sc) + " · " : "") + "그룹 " + (i + 1),
            value: count(g.length, "개 메서드"),
            rows: g.map((id) => entity(id, "연결 그룹 구성 메서드")),
          })),
        ),
      );
  } else if (k === "modularity") {
    const terms = modularityTerms(m);
    push("m", "전체 내부 방향성 간선 수", count(q.edges), edges.map(edge));
    if (terms) {
      for (const [symbol, label, field, filter] of [
        [
          "m_c",
          "군집 내부 간선 수",
          "inside",
          (e: Edge, g: Set<string>) => g.has(e.from) && g.has(e.to),
        ],
        [
          "k_{\\mathrm{out},c}",
          "군집 진출 차수 합",
          "out",
          (e: Edge, g: Set<string>) => g.has(e.from),
        ],
        [
          "k_{\\mathrm{in},c}",
          "군집 진입 차수 합",
          "incoming",
          (e: Edge, g: Set<string>) => g.has(e.to),
        ],
      ] as const)
        push(
          symbol,
          label,
          count(terms.length, "개 군집"),
          [],
          undefined,
          terms.map((t) => ({
            title: "군집 " + (t.i + 1),
            value: count(t[field]),
            rows: uniqueEdges(edges)
              .filter((e) => filter(e, new Set(t.files)))
              .map(edge),
          })),
        );
    } else
      missing("c", "군집별 계산 항", "간선 원본이나 군집별 관계가 충분히 수집되지 않았습니다.");
  } else if (k === "density" || k === "fnDensity" || k === "avgFanout") {
    const isFn = k === "fnDensity",
      members = isFn
        ? s.functions.filter((f) => files.has(f.location.path)).map((f) => entity(f.id))
        : fileList;
    push(
      k === "avgFanout"
        ? "\\sum d_{\\mathrm{out}}(f)"
        : isFn
          ? "E_{\\mathrm{call}}"
          : "E_{\\mathrm{internal}}",
      "실제 직접 참조 간선 수",
      count(q.edges),
      [],
      undefined,
      [...new Set(edges.map((e) => e.from))].map((id) => ({
        title: entity(id).title,
        value: count(edges.filter((e) => e.from === id).length),
        rows: edges.filter((e) => e.from === id).map(edge),
      })),
    );
    push(
      k === "avgFanout" ? "|S|" : "n",
      isFn ? "파일 내 함수 수" : "선택 범위의 파일 수",
      count(isFn ? q.functions : q.files),
      members,
    );
  } else if (k === "coupling") {
    for (const [symbol, label, input, list] of [
      [
        "E_{\\mathrm{in}}",
        "외부 → 내부",
        "incoming",
        edges.filter((e) => !ids.has(e.from) && ids.has(e.to)),
      ],
      [
        "E_{\\mathrm{out}}",
        "내부 → 외부",
        "outgoing",
        edges.filter((e) => ids.has(e.from) && !ids.has(e.to)),
      ],
      [
        "E_{\\mathrm{internal}}",
        "범위 내부 참조",
        "internal",
        edges.filter((e) => ids.has(e.from) && ids.has(e.to)),
      ],
    ] as const)
      push(symbol, label, count(q[input]), list.map(edge));
  } else if (/fanin|fanout|instability/i.test(k)) {
    const incoming = edges.filter((e) => !ids.has(e.from) && ids.has(e.to)),
      outgoing = edges.filter((e) => ids.has(e.from) && !ids.has(e.to)),
      isClass = k.startsWith("class"),
      isFn = k.startsWith("fn"),
      inSym = isClass ? "C_{\\mathrm{in}}" : isFn ? "F_{\\mathrm{in}}" : "C_a",
      outSym = isClass ? "C_{\\mathrm{out}}" : isFn ? "F_{\\mathrm{out}}" : "C_e";
    if (/fanin|instability/i.test(k))
      fan(
        inSym,
        "직접 참조하는 서로 다른 대상",
        /instability/i.test(k) ? q.fanin : v,
        "from",
        incoming,
      );
    if (/fanout|instability/i.test(k))
      fan(outSym, "직접 참조하는 외부 대상", /instability/i.test(k) ? q.fanout : v, "to", outgoing);
  } else if (k === "nest") {
    const fn = s.functions.find((f) => f.id === scope.id);
    push(
      "\\mathrm{depth}(s)",
      "제어 구조별 중첩 깊이",
      count(fn?.controlLocations?.length),
      fn?.controlLocations?.map((l) => ({
        title: l.kind,
        description: "중첩 깊이 " + l.depth,
        path: l.path,
        startLine: l.startLine,
        endLine: l.endLine,
        scopeId: scope.id,
        value: String(l.depth),
      })) || rows,
      fn?.controlLocations ? "AST로 수집된 실제 제어 구조입니다." : "별도 제어 구조 입력 미수집",
    );
  } else if (k === "params") {
    push(
      "\\mathrm{parameters}",
      "함수 선언의 매개변수 수",
      count(v),
      [entity(scope.id, "TypeScript AST 분석 결과", count(v))],
      "매개변수별 위치 대신 실제 함수 선언 범위를 제공합니다.",
    );
  } else if (k === "lines" || k === "fileLines") {
    push(
      "\\mathrm{codeLines}",
      "집계 대상 소스 줄 수",
      count(v, "줄"),
      k === "lines"
        ? [entity(scope.id, "함수 선언 시작부터 끝까지", count(v, "줄"))]
        : [file(scopePath(scope), "전체 파일 원문", count(v, "줄"))],
    );
  } else
    for (const [symbol, label] of defs[k].variables.slice(1))
      missing(symbol, label, "별도의 입력 근거가 제공되지 않았습니다.");
  return variables;
}

function LazyDetails({
  className,
  summary,
  children,
}: {
  className: string;
  summary: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details className={className} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {open && children}
    </details>
  );
}
function VariableGroups({
  groups,
  renderRows,
}: {
  groups: Group[];
  renderRows: (rows: Evidence[]) => ReactNode;
}) {
  const [limit, setLimit] = useState(20);
  return (
    <>
      {groups.slice(0, limit).map((g, j) => (
        <LazyDetails
          className="ev-nested"
          key={j}
          summary={
            <>
              <span>{g.title}</span>
              <span className="ev-nested-count">
                {g.value}{" "}
                <span className="ev-chevron">
                  <Icon name="right" />
                </span>
              </span>
            </>
          }
        >
          <div className="ev-body">
            {g.note && <p>{g.note}</p>}
            {g.rows.length ? renderRows(g.rows) : <p>해당 근거 위치 없음</p>}
          </div>
        </LazyDetails>
      ))}
      {groups.length > limit && (
        <button className="v1-more" onClick={() => setLimit((n) => n + 20)}>
          20개 더 보기 · {limit}/{groups.length}
        </button>
      )}
    </>
  );
}
export function VariableOutline({
  variables,
  cycles = false,
  renderRows,
}: {
  variables: Variable[];
  cycles?: boolean;
  renderRows: (rows: Evidence[]) => ReactNode;
}) {
  return (
    <>
      <p className="evidence-intro">항목을 펼쳐 집계 근거를 확인할 수 있습니다.</p>
      <div className="ev-outline v1-variable-outline">
        {variables.map((v, i) => (
          <LazyDetails
            className={"ev-variable" + (cycles ? " no-symbol" : "")}
            key={i}
            summary={
              <>
                {!cycles && (
                  <span className="ev-symbol">
                    <Formula tex={v.symbol} block={false} />
                  </span>
                )}
                <span className="ev-title">
                  <b>{v.label}</b>
                  <small>
                    {v.missing
                      ? "원본 분석 데이터 없음"
                      : v.groups?.length
                        ? count(v.groups.length, "개 근거 그룹")
                        : v.rows.length
                          ? count(v.rows.length, "개 근거 항목")
                          : "근거 정보"}
                  </small>
                </span>
                <span className={"ev-value" + (v.missing ? " missing" : "")}>{v.value}</span>
                <span className="ev-chevron">
                  <Icon name="right" />
                </span>
              </>
            }
          >
            <div className="ev-body">
              {v.note && <p>{v.note}</p>}
              {v.rows.length > 0 && renderRows(v.rows)}
              {v.groups && <VariableGroups groups={v.groups} renderRows={renderRows} />}{" "}
              {!v.note && !v.rows.length && !v.groups?.length && <p>해당 근거 위치 없음</p>}
            </div>
          </LazyDetails>
        ))}
      </div>
    </>
  );
}
