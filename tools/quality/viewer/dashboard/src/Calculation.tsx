import { num, defs, type Metric, type MetricKey } from "./model";
import { Formula } from "./ui";
import { modularityTerms } from "./InputEvidence";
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
export function Calculation({ m, k }: { m: Metric; k: MetricKey }) {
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
