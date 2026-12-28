import { useEffect, useState, useMemo } from "react";
import type { Provider, Report, Snapshot, HistoryReport } from "./model";
type Details = Snapshot["coverageDetails"][Provider];
export function useCoverageData(report: Report, provider: Provider, active: boolean) {
  const [loaded, setLoaded] = useState<{ report: Report; provider: Provider; data?: Details }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (!active || !report.loadCoverage) return;
    let stale = false;
    report.loadCoverage(provider).then(
      (data) => {
        if (!stale) setLoaded({ report, provider, data });
      },
      () => {
        if (!stale) setLoaded({ report, provider });
      },
    );
    return () => {
      stale = true;
    };
  }, [active, provider, report, attempt]);
  const current = loaded?.report === report && loaded.provider === provider ? loaded : undefined;
  const snapshot = useMemo(
    () =>
      !active || !current?.data
        ? report.snapshot
        : {
            ...report.snapshot,
            coverageDetails: { ...report.snapshot.coverageDetails, [provider]: current.data },
          },
    [current, report, provider, active],
  );
  return {
    snapshot,
    waiting: active && report.loadCoverage && !current?.data,
    failed: !!current && !current.data,
    retry: () => {
      setLoaded(undefined);
      retry((x) => x + 1);
    },
  };
}
// Limit concurrent downloads even if "all" is selected.
export async function hydrate(reports: HistoryReport[]) {
  const queue = reports.filter((r) => r.loadSummary);
  async function next() {
    while (queue.length) await queue.shift()?.loadSummary?.();
  }
  await Promise.all(Array.from({ length: Math.min(queue.length, 4) }, next));
}
