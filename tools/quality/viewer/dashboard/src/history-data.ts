import {
  coverageKinds,
  validateSnapshot,
  type DataStore,
  type Manifest,
  type HistoryReport,
  type HistoryScope,
  type Summary,
  type Point,
  type Report,
} from "./model";
import { checkReport } from "./publication";

type RawPoint = number | null | false;
type Sidecar = Pick<Summary, "schemaVersion" | "analysis"> & {
  rows: Record<
    string,
    { kind: HistoryScope["kind"]; paths?: string[]; values: Record<string, RawPoint> }
  >;
};

function point(value: RawPoint): Point {
  if (value === null) return { status: "not_measured", value: null };
  if (value === false) return { status: "not_applicable", value: null };
  if (!Number.isFinite(value)) throw Error("이력 요약의 측정값이 잘못되었습니다.");
  return { status: "measured", value };
}

export function readSummary(raw: Sidecar, branch: string, commit: string | null): Summary {
  const { analysis, schemaVersion, rows } = raw;
  if (
    schemaVersion !== "1.0.0" ||
    !rows?.root ||
    analysis.mode !== "analysis" ||
    analysis.demo ||
    analysis.branch !== branch ||
    analysis.commit !== commit
  )
    throw Error("분석 이력 요약이 일치하지 않습니다.");
  return {
    analysis,
    schemaVersion,
    lookup(historyKey) {
      if (!Object.hasOwn(rows, historyKey)) return;
      const { kind, paths, values } = rows[historyKey];
      const metrics = Object.fromEntries(
        Object.entries(values)
          .filter(([key]) => !key.includes("."))
          .map(([key, v]) => [key, point(v)]),
      );
      const units = (p: string) =>
        Object.fromEntries(coverageKinds.map((k) => [k, point(values[p + "." + k])])) as Record<
          (typeof coverageKinds)[number],
          Point
        >;
      const coverage =
        "v8.lines" in values ? { v8: units("v8"), istanbul: units("istanbul") } : undefined;
      return { historyKey, kind, paths, metrics, coverage };
    },
  };
}

export function fullReport(report: HistoryReport): Report {
  if ("lookup" in report.snapshot) throw Error("전체 보고서를 불러오지 못했습니다.");
  return { ...report, snapshot: report.snapshot };
}

export function initialBranch(store: DataStore) {
  const demo =
    store.mode === "verification" &&
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("demo") === "1";
  const options = store.branches.filter((b) => Boolean(b.demo) === demo);
  let saved: string | null = null;
  try {
    saved = localStorage.getItem("quality-v1-branch-" + (demo ? "demo" : "actual"));
  } catch {}
  return options.find((b) => b.name === saved) || options[0] || store.branches[0];
}

export async function publishedStore(manifest: Manifest): Promise<DataStore> {
  async function fetchJson(file: string) {
    const response = await fetch("./data/" + file);
    if (!response.ok) throw Error("분석 파일을 불러올 수 없습니다. " + file);
    return response.json();
  }
  async function full(
    branch: Manifest["branches"][number],
    entry: Manifest["branches"][number]["reports"][number],
  ) {
    const snapshot = validateSnapshot(await fetchJson(entry.file));
    checkReport(manifest, branch, entry, snapshot);
    if (entry.policy && !snapshot.analysis.policy) snapshot.analysis.policy = entry.policy;
    return { ...entry, branch: branch.name, snapshot };
  }
  const store: DataStore = {
    mode: "analysis",
    branches: manifest.branches.map(({ name, status }) => ({ name, status, reports: [] })),
    async loadReport(report) {
      if (!("lookup" in report.snapshot)) return fullReport(report);
      const branch = manifest.branches.find((b) => b.name === report.branch)!;
      return full(branch, branch.reports.find((r) => r.id === report.id)!);
    },
    async loadBranch(name) {
      const branch = manifest.branches.find((b) => b.name === name)!;
      const entries = [...branch.reports].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
      return Promise.all(
        entries.map(async (entry, i) => {
          if (i === entries.length - 1) return full(branch, entry);
          if (!entry.summaryFile) throw Error("이력 요약 파일 경로가 없습니다.");
          const snapshot = readSummary(await fetchJson(entry.summaryFile), name, entry.commit);
          return { ...entry, branch: name, snapshot };
        }),
      );
    },
  };
  const active = initialBranch(store);
  active.reports = await store.loadBranch!(active.name);
  return store;
}
