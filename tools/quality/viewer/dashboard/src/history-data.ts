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
  type Branch = Manifest["branches"][number];
  const branchLabel = (b: Branch) =>
    b.generation && b.generation > 1 ? b.name + " · " + b.generation + "회차" : b.name;
  const metadata = (entry: Branch["reports"][number]) => ({
    ...entry,
    official: !!manifest.baseline && entry.commit === manifest.baseline,
    repositoryName: manifest.repository?.name,
  });
  // In-flight requests share a promise. Limit retained full reports and coverage maps.
  const cache = new Map<string, Promise<any>>();
  function fetchJson(file: string, packed?: number) {
    const path = file + (packed ? ".gz" : "");
    const previous = cache.get(path);
    if (previous) return previous;
    const task = readJson(path, packed).catch((error) => {
      if (cache.get(path) === task) cache.delete(path);
      throw error;
    });
    cache.set(path, task);
    while (cache.size > 4) cache.delete(cache.keys().next().value!);
    return task;
  }
  async function readJson(file: string, packed?: number) {
    const response = await fetch("./data/" + file, { signal: AbortSignal.timeout(45000) });
    if (!response.ok) throw Error("분석 파일을 불러올 수 없습니다. " + file);
    if (!packed) return response.json();
    const blob = await response.blob();
    const header = new Uint8Array(await blob.slice(0, 2).arrayBuffer());
    if (header[0] !== 31 || header[1] !== 139) return JSON.parse(await blob.text());
    if (typeof DecompressionStream === "undefined")
      throw Error("압축 파일을 지원하는 최신 브라우저가 필요합니다.");
    return new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).json();
  }
  async function full(
    branch: Manifest["branches"][number],
    entry: Manifest["branches"][number]["reports"][number],
  ) {
    const snapshot = validateSnapshot(await fetchJson(entry.file, entry.packed));
    checkReport(manifest, branch, entry, snapshot);
    if (manifest.repository) snapshot.analysis.repositoryName = manifest.repository.name;
    if (entry.policy && !snapshot.analysis.policy) snapshot.analysis.policy = entry.policy;
    const loadCoverage: Report["loadCoverage"] = entry.packed
      ? async (provider) => {
          const digest = entry.coverageBlocks?.[provider];
          if (digest && !/^[0-9a-f]{64}$/.test(digest)) throw Error("잘못된 근거 식별자");
          const path = digest
            ? "units-" + provider + "-" + digest + ".json"
            : entry.file + "." + provider;
          const result = await fetchJson(path, 1);
          if (
            (digest ? result.digest !== digest : result.commit !== entry.commit) ||
            result.provider !== provider ||
            !result.details
          )
            throw Error("커버리지 근거 불일치");
          return result.details;
        }
      : undefined;
    return { ...metadata(entry), branch: branchLabel(branch), snapshot, loadCoverage };
  }
  const store: DataStore = {
    mode: "analysis",
    baseline: manifest.baseline,
    repository: manifest.repository,
    metadataStale: manifest.metadataStale,
    gaps: manifest.gaps,
    branches: manifest.branches.map((b) => ({
      name: branchLabel(b),
      status: b.status,
      reports: [],
    })),
    async loadReport(report) {
      if (!("lookup" in report.snapshot)) return fullReport(report);
      const branch = manifest.branches.find((b) => branchLabel(b) === report.branch)!;
      return full(branch, branch.reports.find((r) => r.id === report.id)!);
    },
    async loadBranch(name) {
      const branch = manifest.branches.find((b) => branchLabel(b) === name)!;
      const entries = [...branch.reports].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
      const newest = entries.at(-1)!;
      let latest: Report;
      for (;;) {
        const candidate = entries.at(-1)!;
        try {
          latest = await full(branch, candidate);
          if (candidate !== newest) latest.fallbackFrom = newest.commit ?? newest.id;
          break;
        } catch (error) {
          if (entries.length === 1 || entries.length <= branch.reports.length - 2) throw error;
          entries.pop();
        }
      }
      return Promise.all(
        entries.map(async (entry, i) => {
          if (i === entries.length - 1) return latest;

          const report: HistoryReport = {
            ...metadata(entry),
            branch: name,
            summaryState: "pending",
            snapshot: {
              schemaVersion: "1.0.0",
              analysis: {
                mode: "analysis",
                commit: entry.commit,
                branch: name,
                scope: "",
                versions: null,
                measurementPolicy: "",
                sonarVersion: null,
              },
              lookup: () => undefined,
            },
          };
          let pending: Promise<void> | undefined;
          report.loadSummary = () =>
            (pending ??= (async () => {
              try {
                if (!entry.summaryFile) throw Error("요약 경로 없음");
                report.snapshot = readSummary(
                  await fetchJson(entry.summaryFile, entry.packed),
                  branch.name,
                  entry.commit,
                );
                delete report.summaryState;
                delete report.loadSummary;
              } catch {
                report.summaryState = "failed";
              } finally {
                pending = undefined;
              }
            })());
          if (i >= entries.length - 2 || !entry.packed) await report.loadSummary();
          return report;
        }),
      );
    },
  };
  const active = initialBranch(store);
  active.reports = await store.loadBranch!(active.name);
  return store;
}
