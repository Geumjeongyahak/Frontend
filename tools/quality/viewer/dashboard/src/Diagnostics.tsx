import { useEvaluation } from "./Evaluation";
import { useState } from "react";
import {
  byHistory,
  compare,
  deltaLabel,
  displayValue,
  metric,
  num,
  scopeName,
  scopePath,
  statusLabel,
  type CoverageKind,
  type Metric,
  type MetricKey,
  type Provider,
  type Report,
  type HistoryReport,
  type Point,
  type Scope,
  snapshotIndex,
} from "./model";
import { collectEvidence, type Evidence } from "./evidence-data";
import { cycleGroups, CycleGroupList } from "./Cycles";
import { Icon } from "./ui";

export function ThresholdRanges({ k }: { k: MetricKey }) {
  const { defs } = useEvaluation();
  const c = defs[k];
  if (c.unknown) return <p className="v1-no-target">당시 기준 미확인</p>;
  if (c.target === undefined)
    return (
      <p className="v1-no-target">
        고정 목표치 및 양호·위험 구간 없음. 동일한 분석 방식과 범위에서 변화량을 비교합니다.
      </p>
    );
  const w = c.warn ?? c.target,
    u = c.unit,
    threshold = (v: number) => num(v, k) + u;
  const high = c.direction === "high";
  const ranges = [
    high ? "≥ " + threshold(c.target) : "≤ " + threshold(c.target),
    w === c.target
      ? "해당 없음"
      : high
        ? threshold(w) + " 이상 ~ " + threshold(c.target) + " 미만"
        : threshold(c.target) + " 초과 ~ " + threshold(w) + " 이하",
    high ? "< " + threshold(w) : "> " + threshold(w),
  ];
  return (
    <div className="info-ranges">
      {(["good", "warn", "bad"] as const).map((s, i) => (
        <div className={"info-range " + s} key={s}>
          <b>{statusLabel[s]}</b>
          {ranges[i]}
        </div>
      ))}
    </div>
  );
}

function Gauge({ k, m }: { k: MetricKey; m: Metric | undefined }) {
  const { defs, target } = useEvaluation();
  const c = defs[k],
    v = m?.value;
  if (v == null || c.target === undefined || c.target === 0 || c.warn === undefined) return null;
  const high = c.direction === "high",
    lo = Math.min(c.target, c.warn),
    hi = Math.max(c.target, c.warn),
    max = high && c.unit === "%" ? 100 : Math.max(c.target * 1.25, c.warn * 1.5, v * 1.05, 1),
    pct = (n: number) => Math.max(0, Math.min(100, (100 * n) / max)),
    a = pct(lo),
    b = pct(hi) - a;
  return (
    <>
      <div
        className="gauge"
        role="img"
        aria-label={c.label + " 현재 " + displayValue(m, k) + " · " + target(k)}
      >
        <span style={{ width: a + "%", background: "var(--" + (high ? "bad" : "good") + ")" }} />
        <span style={{ width: b + "%", background: "var(--warn)" }} />
        <span
          style={{ width: 100 - a - b + "%", background: "var(--" + (high ? "good" : "bad") + ")" }}
        />
        <i className="pointer" style={{ left: pct(v) + "%" }} />
      </div>
      <div className="scale gauge-labels">
        <span className="gauge-zero">0</span>
        <span className="gauge-tick" style={{ left: a + "%" }}>
          {high ? "위험 <" : "양호 ≤"} {num(lo, k)}
        </span>
        {hi !== lo && (
          <span className="gauge-tick" style={{ left: pct(hi) + "%" }}>
            {high ? "양호 ≥" : "위험 >"} {num(hi, k)}
          </span>
        )}
        <span className="gauge-end">{num(max, k)}</span>
      </div>
    </>
  );
}
type Props = {
  report: Report;
  reference?: HistoryReport;
  baseline: boolean;
  latest: boolean;
  scope: Scope;
  k: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  select: (s: Scope) => void;
  open: (e: Evidence) => void;
};
const maxKeys = ["ccMax", "cogMax"];
const relationKeys = [
  "fanin",
  "fanout",
  "avgFanout",
  "instability",
  "coupling",
  "density",
  "fnFanIn",
  "fnFanOut",
  "fnDensity",
  "classFanIn",
  "classFanOut",
  "classInstability",
];
const fileKeys = ["dup", "unused", "typeErrors", "lint", "lintWarnings", "coverage", "fileLines"];
type Rank = { scope: Scope; value?: number; key: MetricKey };
function Rankings({ items, select }: { items: Rank[]; select: Props["select"] }) {
  const { defs, status } = useEvaluation();
  const [limit, setLimit] = useState(10),
    max = Math.max(1, ...items.map((x) => Math.abs(x.value ?? 0)));
  return (
    <>
      {items.slice(0, limit).map(({ scope, value, key }) => {
        const tone =
          value == null ? "neutral" : status({ status: "measured", value } as Metric, key);
        return (
          <button
            type="button"
            className="rank-row"
            key={scope.id}
            title={scopePath(scope) + " · " + scopeName(scope)}
            onClick={() => select(scope)}
          >
            <span className="rank-name">{scopeName(scope)}</span>
            {value != null && (
              <>
                <span className="rank-line">
                  <span
                    style={{
                      width: (Math.abs(value) / max) * 100 + "%",
                      background: "var(--" + (tone === "neutral" ? "accent" : tone) + ")",
                    }}
                  />
                </span>
                <span className={"rank-value " + tone}>
                  {num(value, key)}
                  {defs[key].unit}
                </span>
              </>
            )}
            <Icon name="right" />
          </button>
        );
      })}
      {items.length > limit && (
        <button className="v1-more" onClick={() => setLimit((x) => x + 10)}>
          10개 더 보기 · {limit}/{items.length}
        </button>
      )}
    </>
  );
}
function Components({ report, scope, k, provider, coverage, select, open }: Props) {
  const { status } = useEvaluation();
  const s = report.snapshot,
    m = metric(scope, k, provider, coverage),
    q = m?.inputs || {},
    paths = new Set(scope.paths || [scopePath(scope)]);
  const lookup = (id: string) => snapshotIndex(s).scopes.get(id);
  const [limit, setLimit] = useState(10);
  if (!m || m.status !== "measured")
    return <p className="help">{m?.reason || "측정 데이터 없음"}</p>;
  if (k === "cycles") {
    const groups = cycleGroups(m, s);
    return groups.length ? (
      <CycleGroupList
        groups={groups}
        heading={false}
        openFile={(p) =>
          open({ title: p.split("/").at(-1) || p, description: "순환 의존 그룹", path: p })
        }
      />
    ) : (
      <p className="help">선택 범위가 참여하는 순환 그룹이 없습니다.</p>
    );
  }
  if (k === "modularity") {
    const groups = (q.groups || []) as string[][];
    return groups.length ? (
      <div className="component-list">
        {groups.map((group, i) => (
          <div className="group-card" key={i}>
            <h4>
              그래프 군집 {i + 1} · {group.length}개 파일
            </h4>
            {group.map((p) => {
              const file = lookup("file:" + p);
              return file ? (
                <button className="rank-row" key={p} onClick={() => select(file)} title={p}>
                  <span className="rank-name">{scopeName(file)}</span>
                  <Icon name="right" />
                </button>
              ) : (
                <p key={p}>{p} · 범위 미수집</p>
              );
            })}
          </div>
        ))}
      </div>
    ) : (
      <p className="help">군집 입력값 미수집</p>
    );
  }
  if (k === "lcom4" || k === "lcomMax") {
    const classes =
      k === "lcom4"
        ? [scope]
        : ((q.classes as { id: string; groups: number }[]) || [])
            .map((x) => lookup(x.id))
            .filter((x): x is Scope => !!x);
    return classes.length ? (
      <div className="component-list">
        {classes.map((c) => {
          const groups = (c.metrics.lcom4?.inputs.groups || []) as string[][];
          return (
            <div className="group-card" key={c.id}>
              <h4>
                {scopeName(c)} · {groups.length}개 연결 그룹
              </h4>
              {groups.map((g, i) => (
                <p key={i}>
                  그룹 {i + 1}:{" "}
                  {g
                    .map((id) => {
                      const fn = lookup(id);
                      return fn ? scopeName(fn) : id;
                    })
                    .join(" · ")}
                </p>
              ))}
              {c.id !== scope.id && (
                <button className="rank-row" onClick={() => select(c)}>
                  <span className="rank-name">클래스 상세 분석</span>
                  <Icon name="right" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    ) : (
      <p className="help">분석 가능한 클래스 없음</p>
    );
  }
  if (maxKeys.includes(k)) {
    const values = (q.values || []) as { id: string; value: number }[],
      items = values
        .flatMap((v) => {
          const sc = lookup(v.id);
          return sc ? [{ scope: sc, value: v.value, key: k }] : [];
        })
        .sort((a, b) => b.value - a.value);
    const total = values.length,
      counts = ["good", "warn", "bad"].map(
        (st) =>
          values.filter((v) => status({ status: "measured", value: v.value } as Metric, k) === st)
            .length,
      );
    const expected =
      scope.kind === "class"
        ? snapshotIndex(s).classes.get(scope.id)?.methods?.length || 0
        : s.functions.filter((f) => paths.has(f.location.path)).length;
    return (
      <>
        {total > 0 && (
          <div className="component-distribution">
            <h4>함수별 품질 분포 · {total}개</h4>
            <div className="help">
              기준 초과 {num(((counts[1] + counts[2]) * 100) / total)}% · {counts[1] + counts[2]}개
              {expected > total ? " · 미측정 " + (expected - total) + "개" : ""}
            </div>
            <div className="distribution">
              {counts.map((n, i) => (
                <span
                  key={i}
                  style={{
                    width: (n / total) * 100 + "%",
                    background: "var(--" + ["good", "warn", "bad"][i] + ")",
                  }}
                />
              ))}
            </div>
            <div className="distribution-legend">
              {counts.map((n, i) => (
                <div key={i}>
                  <span className={["good", "warn", "bad"][i]}>
                    {["양호", "개선 필요", "위험"][i]}
                  </span>
                  <b>{n}개</b>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="component-list">
          <Rankings items={items} select={select} />
        </div>
      </>
    );
  }
  if (k === "methodCount") {
    return (
      <div className="component-list">
        <Rankings
          items={((q.methods || []) as string[]).flatMap((id) => {
            const sc = lookup(id);
            return sc ? [{ scope: sc, key: k }] : [];
          })}
          select={select}
        />
      </div>
    );
  }
  if (relationKeys.includes(k)) {
    const rels = collectEvidence(m, k, s, scope, provider, coverage).filter((r) => r.relation);
    return rels.length ? (
      <>
        <div className="help">수집된 참조 관계 {rels.length}개</div>
        <div className="component-list">
          {rels.slice(0, limit).map((r, i) => (
            <button className="rank-row" title={r.title} key={i} onClick={() => open(r)}>
              <span className="rank-name">{r.title}</span>
              <Icon name="right" />
            </button>
          ))}
          {rels.length > limit && (
            <button className="v1-more" onClick={() => setLimit((x) => x + 10)}>
              10개 더 보기 · {limit}/{rels.length}
            </button>
          )}
        </div>
      </>
    ) : (
      <p className="help">해당 직접 참조 관계가 없습니다.</p>
    );
  }
  const items = s.scopes
    .filter((x) => x.kind === "file" && paths.has(scopePath(x)))
    .flatMap((x) => {
      const v = metric(x, k, provider, coverage);
      return v?.status === "measured" && v.value != null
        ? [{ scope: x, value: v.value, key: k }]
        : [];
    })
    .sort((a, b) => (k === "coverage" ? a.value - b.value : b.value - a.value));
  return items.length ? (
    <div className="component-list">
      <Rankings items={items} select={select} />
    </div>
  ) : (
    <p className="help">측정된 구성 요소 없음</p>
  );
}
export function Diagnostics(props: Props) {
  const { report, reference, baseline, latest, scope, k, provider, coverage } = props;
  const { defs, status, target, deltaTone } = useEvaluation();
  const c = defs[k],
    m = metric(scope, k, provider, coverage),
    other = reference ? byHistory(reference.snapshot, scope) : undefined,
    b = metric(other, k, provider, coverage),
    diff = compare(report, scope, k, reference, provider, coverage);
  const head = baseline
    ? "기준선 대비"
    : reference
      ? reference.pr === null
        ? "직전 분석 대비"
        : "직전 PR 대비"
      : "이전 분석 없음";
  const maxV = Math.max(
      1,
      Math.abs(m?.value ?? 0),
      Math.abs(b?.value ?? 0),
      Math.abs(c.target ?? 0),
    ),
    bar = (name: string, v: Point | undefined, kind: string, absent = false) => (
      <div className="compare">
        <span>{name}</span>
        <div className="track">
          {v?.value != null && (
            <div
              className={"bar " + kind}
              style={{ width: (Math.abs(v.value) / maxV) * 100 + "%" }}
            />
          )}
        </div>
        <span className="value">{absent ? "범위 없음" : displayValue(v, k)}</span>
      </div>
    );
  const breakdown =
    maxKeys.includes(k) ||
    ["cycles", "modularity", "lcom4", "lcomMax", "methodCount"].includes(k) ||
    relationKeys.includes(k) ||
    ((scope.kind === "root" || scope.kind === "dir") && fileKeys.includes(k));
  const title = maxKeys.includes(k)
    ? "복잡도가 높은 함수"
    : k === "cycles"
      ? "순환 그룹"
      : k === "modularity"
        ? "그래프 군집"
        : relationKeys.includes(k)
          ? "참조 관계"
          : "구성 요소";
  return (
    <div className={"metric-diagnostic-grid" + (breakdown ? "" : " one")}>
      <section className="metric-compare">
        <div className="baseline-compare-head">
          <h3>{head}</h3>
          {reference && (
            <small title={reference.commit || ""}>
              {reference.pr != null ? "PR #" + reference.pr : "최초 분석"} ·{" "}
              {reference.commit?.slice(0, 7)}
            </small>
          )}
        </div>
        {reference && bar(baseline ? "기준선" : "직전", b, "", !other)}
        {bar(latest ? "현재" : "당시", m, status(m, k) === "neutral" ? "current" : status(m, k))}
        <div className="comparison-delta">
          <span>변화량</span>
          <span className={"delta " + deltaTone(k, diff.delta)} title={diff.reason}>
            {deltaLabel(k, diff.delta, !!reference)}
          </span>
        </div>
        {diff.reason && <p className="baseline-comparison-note">{diff.reason}</p>}
        {baseline && reference && Date.parse(reference.date) > Date.parse(report.date) && (
          <p className="baseline-comparison-note">
            조회 시점보다 이후의 커밋을 기준으로 비교합니다.
          </p>
        )}
        <Gauge k={k} m={m} />
        <p className="metric-target">
          {c.target === undefined
            ? c.unknown
              ? target(k)
              : "고정 임계값 없이 동일 범위의 변화량 비교"
            : "목표 " +
              target(k) +
              (c.warn === c.target || c.warn === undefined
                ? ""
                : " · 위험 " +
                  (c.direction === "high" ? "<" : ">") +
                  " " +
                  num(c.warn, k) +
                  c.unit)}
        </p>
      </section>
      {breakdown && (
        <section className="metric-components">
          <h3>{title}</h3>
          <Components {...props} />
        </section>
      )}
    </div>
  );
}
