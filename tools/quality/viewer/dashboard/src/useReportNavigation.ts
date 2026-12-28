import { useState, useMemo, useRef, type RefObject } from "react";
import { fullReport, initialBranch } from "./history-data";
import {
  type DataStore,
  type HistoryReport,
  type Report,
  type Scope,
  type MetricKey,
  firstMetric,
  relatedMetric,
  scopeNavigation,
  support,
  createTree,
  snapshotIndex,
} from "./model";
import { scrollPaneTo } from "./scroll";

export function useReportNavigation(store: DataStore, main: RefObject<HTMLElement | null>) {
  const [currentBranch, setCurrentBranch] = useState(() => initialBranch(store));
  const branch = currentBranch.name;
  const [loadMessage, setLoadMessage] = useState("");

  // Loading may complete out of order. A new user action invalidates the pending result.
  const request = useRef(0);
  function cancelNavigation() {
    request.current++;
    setLoadMessage("");
  }
  const [view, setView] = useState(() => fullReport(currentBranch.reports.at(-1)!)),
    [selectedId, setSelectedId] = useState("root"),
    [currentKey, setCurrentKey] = useState<MetricKey>(() => firstMetric("root")),
    [expanded, setExpanded] = useState(new Set(["root", "dir:src"])),
    [search, setSearch] = useState("");
  const [fallback, setFallback] = useState("");
  const snapshot = view.snapshot;
  const tree = useMemo(() => createTree(snapshot), [snapshot]);

  const scope = snapshotIndex(snapshot).scopes.get(selectedId) ?? tree.root;
  const key = support[scope.kind].includes(currentKey) ? currentKey : firstMetric(scope.kind);
  function collapseBranch(next: Set<string>, id: string) {
    next.delete(id);
    for (const child of tree.children.get(id) || []) collapseBranch(next, child.id);
  }
  function expandOneLevel(next: Set<string>, id: string) {
    if (next.has(id) || !tree.children.get(id)?.length) return;
    for (const child of tree.children.get(id) || []) collapseBranch(next, child.id);
    next.add(id);
  }
  function toggleBranch(next: Set<string>, id: string) {
    if (next.has(id)) collapseBranch(next, id);
    else expandOneLevel(next, id);
  }
  function toggleTree(id: string) {
    setExpanded((old) => {
      const next = new Set(old);
      toggleBranch(next, id);
      return next;
    });
  }
  function select(s: Scope, fromTree = false) {
    cancelNavigation();
    const searching = !!search.trim();
    if (searching) setSearch("");
    setExpanded((old) => {
      const next = new Set(old);
      let parent = tree.parents.get(s.id);
      while (parent) {
        next.add(parent);
        parent = tree.parents.get(parent);
      }
      if (fromTree && !searching) toggleBranch(next, s.id);
      else expandOneLevel(next, s.id);
      return next;
    });
    if (fromTree && !searching && s.id === selectedId) return;
    setSelectedId(s.id);
    setFallback("");
    setCurrentKey((k) => (fromTree ? firstMetric(s.kind) : relatedMetric(k, s.kind)));
    scrollPaneTo(main.current, 0);
  }
  const latestSelection = useRef<{
    scope: Scope;
    snapshot: Report["snapshot"];
    key: MetricKey;
    expanded: Set<string>;
  } | null>(null);
  const restoreScope = (
    r: Report,
    request: Scope,
    oldSnapshot: Report["snapshot"],
    oldExpanded: Set<string>,
    preferred: MetricKey,
  ) => {
    const next = scopeNavigation(request, oldSnapshot, r.snapshot, oldExpanded, preferred);
    setView(r);
    setSelectedId(next.scope.id);
    setCurrentKey(next.key);
    setExpanded(next.expanded);
    setSearch("");
    setFallback(next.fallback);
    scrollPaneTo(main.current, 0);
  };
  async function navigate<T>(load: () => Promise<T>, apply: (value: T) => void) {
    const ticket = ++request.current;
    setLoadMessage("분석 결과를 불러오는 중…");
    try {
      const value = await load();
      if (ticket !== request.current) return;
      apply(value);
      setLoadMessage("");
    } catch (e) {
      if (ticket === request.current)
        setLoadMessage(e instanceof Error ? e.message : "분석을 불러올 수 없습니다.");
    }
  }
  function openReport(entry: HistoryReport) {
    if (store.loadReport) return navigate(() => store.loadReport!(entry), showReport);
    showReport(fullReport(entry));
  }
  function showReport(r: Report) {
    const latest = currentBranch.reports.at(-1)!;
    if (view.id === latest.id && r.id !== latest.id)
      latestSelection.current = { scope, snapshot, key, expanded: new Set(expanded) };
    const saved = r.id === latest.id ? latestSelection.current : null;
    restoreScope(
      r,
      saved?.scope || scope,
      saved?.snapshot || snapshot,
      saved?.expanded || expanded,
      saved?.key || key,
    );
    if (r.id === latest.id) latestSelection.current = null;
  }
  function switchBranch(b: string) {
    if (b === branch) return cancelNavigation();
    const next = store.branches.find((x) => x.name === b)!;
    if (store.loadBranch)
      return navigate(
        () => store.loadBranch!(b),
        (reports) => showBranch({ ...next, reports }),
      );
    showBranch(next);
  }
  function showBranch(next: DataStore["branches"][number]) {
    const b = next.name;
    const latest = fullReport(next.reports.at(-1)!);
    setCurrentBranch(next);
    latestSelection.current = null;
    try {
      localStorage.setItem("quality-v1-branch-" + (next.demo ? "demo" : "actual"), b);
      const url = new URL(location.href);
      if (next.demo) url.searchParams.set("demo", "1");
      else url.searchParams.delete("demo");
      window.history.replaceState(null, "", url);
    } catch {}
    restoreScope(latest, scope, snapshot, expanded, key);
  }

  function collapse() {
    cancelNavigation();
    setExpanded(new Set());
    setSelectedId("root");
    setCurrentKey(firstMetric("root"));
    setSearch("");
    setFallback("");
    scrollPaneTo(main.current, 0);
  }
  function chooseMetric(k: MetricKey) {
    cancelNavigation();
    setCurrentKey(k);
  }
  return {
    currentBranch,
    branch,
    loadMessage,
    view,
    snapshot,
    scope,
    key,
    tree,
    expanded,
    search,
    setSearch,
    select,
    toggleTree,
    collapse,
    fallback,
    chooseMetric,
    cancelNavigation,
    openReport,
    switchBranch,
  };
}
