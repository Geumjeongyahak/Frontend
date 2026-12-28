import { num, type Snapshot, type Provider, type CoverageKind, type RawCoverage } from "./model";
import type { Evidence } from "./evidence-data";

type Unit = { hit: number; row: Evidence };
// Reuse unit rows across the detail list and all three variable groups. Retain
// only the most recently requested unit type for each immutable file report.
const lastUnits = new WeakMap<
  RawCoverage,
  { kind: CoverageKind; path: string; provider: Provider; units: Unit[] }
>();
export function coverageUnits(s: Snapshot, p: Provider, k: CoverageKind, path: string) {
  const data = s.coverageDetails[p]?.[path];
  if (!data) return null;
  const last = lastUnits.get(data);
  if (last?.kind === k && last.path === path && last.provider === p) return last.units;
  const units: Unit[] = [];
  const add = (
    id: string,
    hit: number,
    start: number | undefined,
    end: number | undefined,
    title: string,
  ) => {
    const startLine = start && Number.isSafeInteger(start) && start > 0 ? start : undefined;
    const endLine =
      startLine && end && Number.isSafeInteger(end) && end >= startLine ? end : startLine;
    units.push({
      hit,
      row: {
        unitId: JSON.stringify([p, k, path, id]),
        title,
        path,
        startLine,
        endLine,
        description: hit > 0 ? "실행 " + num(hit) + "회" : "미실행",
      },
    });
  };
  if (k === "lines") {
    const lines = new Map<number, number>();
    for (const [id, l] of Object.entries(data.statementMap)) {
      const line = l.start?.line;
      if (Number.isSafeInteger(line) && line > 0)
        lines.set(line, Math.max(lines.get(line) || 0, data.s[id] || 0));
    }
    for (const [line, hit] of [...lines].sort((a, b) => a[0] - b[0]))
      add(String(line), hit, line, line, "라인 " + line);
  } else if (k === "statements") {
    for (const [id, l] of Object.entries(data.statementMap))
      add(id, data.s[id] || 0, l.start?.line, l.end?.line, "구문 " + id);
  } else if (k === "functions") {
    for (const [id, l] of Object.entries(data.fnMap))
      add(id, data.f[id] || 0, l.loc.start?.line, l.loc.end?.line, l.name + "() · 함수 " + id);
  } else {
    for (const [id, b] of Object.entries(data.branchMap))
      b.locations.forEach((l, i) =>
        add(
          id + ":" + i,
          data.b[id]?.[i] || 0,
          l?.start?.line,
          l?.end?.line,
          "분기 " + id + " · " + (i + 1),
        ),
      );
  }
  lastUnits.set(data, { provider: p, kind: k, path, units });
  return units;
}

export function coverageSummary(rows: Evidence[]) {
  const locations = new Set<string>();
  let units = 0,
    unknown = 0;
  for (const row of rows) {
    if (!row.unitId) continue;
    units++;
    if (row.startLine) locations.add(JSON.stringify([row.path, row.startLine, row.endLine]));
    else unknown++;
  }
  return (
    "파일 요약 " +
    num(rows.length - units) +
    "개 · 미실행 근거 " +
    num(units) +
    "개 · 고유 줄 범위 " +
    num(locations.size) +
    "개" +
    (unknown ? " · 위치 미확인 " + num(unknown) + "개" : "")
  );
}
