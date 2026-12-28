import { useEvaluation } from "./Evaluation";
import {
  type createTree,
  scopeName,
  scopePath,
  metricKeys,
  metric,
  type Snapshot,
  type Scope,
  type Provider,
  type CoverageKind,
} from "./model";
import { Icon } from "./ui";
export function Explorer({
  snapshot,
  tree,
  selected,
  expanded,
  search,
  setSearch,
  select,
  toggle,
  collapse,
  provider,
  coverage,
}: {
  snapshot: Snapshot;
  tree: ReturnType<typeof createTree>;
  selected: Scope;
  expanded: Set<string>;
  search: string;
  setSearch: (s: string) => void;
  select: (s: Scope) => void;
  toggle: (s: string) => void;
  collapse: () => void;
  provider: Provider;
  coverage: CoverageKind;
}) {
  const { status } = useEvaluation();
  const rows: { scope: Scope; depth: number }[] = [];
  const walk = (s: Scope, depth: number) => {
    rows.push({ scope: s, depth });
    if (expanded.has(s.id)) for (const c of tree.children.get(s.id) || []) walk(c, depth + 1);
  };
  const q = search.trim().toLowerCase();
  if (q)
    for (const s of snapshot.scopes.filter((s) =>
      (scopeName(s) + " " + scopePath(s)).toLowerCase().includes(q),
    ))
      rows.push({ scope: s, depth: 0 });
  else walk(tree.root, 0);
  return (
    <aside aria-label="코드 탐색기">
      <div className="tree-head">
        <div className="tree-heading-row">
          <h2>코드 탐색기</h2>
          <button className="tree-collapse-all" aria-label="모두 접기" onClick={collapse}>
            <Icon name="collapse" />
          </button>
        </div>
        <label className="search">
          <Icon name="search" />
          <input
            aria-label="파일·폴더·함수 검색"
            type="search"
            placeholder="파일·폴더·함수 검색"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>
      <div className="tree">
        {rows.map(({ scope: s, depth }) => {
          const has = !!tree.children.get(s.id)?.length && !q;
          const states = metricKeys
            .filter((k) => s.metrics[k])
            .map((k) => status(metric(s, k, provider, coverage), k));
          const st = states.includes("bad")
            ? "bad"
            : states.includes("warn")
              ? "warn"
              : states.includes("good")
                ? "good"
                : "neutral";
          return (
            <div
              key={s.id}
              data-scope-id={s.id}
              className={"tree-row kind-" + s.kind + (selected.id === s.id ? " selected" : "")}
              style={{ paddingLeft: 2 + depth * 12 }}
              onClick={() => select(s)}
            >
              {has ? (
                <button
                  className="toggle"
                  aria-label={(expanded.has(s.id) ? "접기 " : "펼치기 ") + scopeName(s)}
                  aria-expanded={expanded.has(s.id)}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(s.id);
                  }}
                >
                  <Icon name={expanded.has(s.id) ? "down" : "right"} />
                </button>
              ) : (
                <span className="toggle-placeholder" />
              )}
              <button
                className="node-label"
                aria-current={selected.id === s.id ? "true" : undefined}
                title={scopePath(s) || scopeName(s)}
                aria-expanded={has ? expanded.has(s.id) : undefined}
              >
                <span className={"node-icon node-" + s.kind}>
                  <Icon
                    name={
                      s.kind === "root" || s.kind === "dir"
                        ? expanded.has(s.id)
                          ? "open"
                          : "folder"
                        : s.kind
                    }
                  />
                </span>
                <span className="tree-label-text">
                  <span className="name">{scopeName(s)}</span>
                  {q && scopePath(s) && <small className="tree-search-path">{scopePath(s)}</small>}
                </span>
              </button>
              <span className={"dot " + st} />
            </div>
          );
        })}
        {!rows.length && <p className="empty">검색 결과가 없습니다.</p>}
      </div>
      <div className="legend">
        <span>
          <i className="dot good" />
          양호
        </span>
        <span>
          <i className="dot warn" />
          개선 필요
        </span>
        <span>
          <i className="dot bad" />
          위험
        </span>
      </div>
    </aside>
  );
}
