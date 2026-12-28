import { useEvaluation } from "./Evaluation";
import {
  groups,
  support,
  metric,
  compare,
  coverageLabel,
  statusLabel,
  num,
  deltaLabel,
  type HistoryReport,
  type Report,
  type MetricKey,
  type Scope,
  type Provider,
  type CoverageKind,
} from "./model";
import { Badge } from "./ui";
export function MetricCards({
  view,
  scope,
  active,
  provider,
  coverage,
  previous,
  metricSelect,
}: {
  view: Report;
  scope: Scope;
  active: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  previous: HistoryReport | undefined;
  metricSelect: (key: MetricKey) => void;
}) {
  const { defs, status, target, deltaTone } = useEvaluation();
  return (
    <div className="metric-group-stack">
      {groups.map((g) => {
        const keys = g.keys.filter((k) => support[scope.kind].includes(k));
        return keys.length ? (
          <section className="metric-group" key={g.name}>
            <h3>{g.name}</h3>
            <div className="metrics unified-metrics">
              {keys.map((k) => {
                const def = defs[k],
                  v = metric(scope, k, provider, coverage),
                  state = status(v, k),
                  diff = compare(view, scope, k, previous, provider, coverage);
                return (
                  <div className="metric-wrap" key={k}>
                    <button
                      data-metric={k}
                      className={"metric " + (active === k ? "active" : "")}
                      aria-pressed={active === k}
                      title={def.desc}
                      onClick={() => metricSelect(k)}
                    >
                      <div className="metric-head">
                        <span className="metric-label">
                          {k === "coverage" ? "커버리지 · " + coverageLabel[coverage] : def.label}
                        </span>
                        <Badge
                          state={state}
                          label={
                            v?.status === "not_applicable"
                              ? "해당 없음"
                              : v?.status === "not_measured"
                                ? "미측정"
                                : statusLabel[state]
                          }
                        />
                      </div>
                      <div className={"metric-val " + state}>
                        {num(v?.value, k)}
                        {v?.value != null && <small>{def.unit}</small>}
                      </div>
                      <div className="metric-bottom">
                        <span>{def.target === undefined ? target(k) : "목표 " + target(k)}</span>
                        <span
                          className={
                            "delta " +
                            deltaTone(k, diff.delta) +
                            (diff.delta === null ? " comparison-unavailable" : "")
                          }
                          title={diff.reason}
                        >
                          {deltaLabel(k, diff.delta, !!previous)}
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null;
      })}
    </div>
  );
}
