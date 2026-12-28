import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { fullReport, initialBranch, publishedStore } from "./history-data";
import { checkManifest } from "./publication";
import {
  type DataStore,
  type Manifest,
  type Report,
  type HistoryReport,
  type Scope,
  type MetricKey,
  type Provider,
  type CoverageKind,
  defs,
  groups,
  metricKeys,
  support,
  kindLabel,
  kinds,
  coverageLabel,
  coverageKinds,
  metric,
  num,
  target,
  status,
  statusLabel,
  scopeName,
  scopePath,
  displayValue,
  createTree,
  compare,
  dateLabel,
  validateSnapshot,
  reportLabel,
  byHistory,
  fileLines,
  deltaLabel,
  deltaTone,
  scopeNavigation,
  firstMetric,
  relatedMetric,
} from "./model";
import { Icon, Badge, Back, Formula, Section } from "./ui";
import { Explorer } from "./Explorer";
import { History } from "./History";
import { EvidencePanel, SourcePage, type Evidence } from "./Evidence";
import { CycleProcedure } from "./Cycles";
import { Diagnostics, ThresholdRanges } from "./Diagnostics";
import "katex/dist/katex.min.css";
import "./legacy.css";
import "./style.css";
// Match the original HTML's deterministic easing rather than browser-dependent smooth scrolling.
const scrollAnimations = new WeakMap<HTMLElement, () => void>();
function scrollPaneTo(pane: HTMLElement | null, top: number) {
  if (!pane) return;
  scrollAnimations.get(pane)?.();
  const end = Math.max(0, Math.min(top, pane.scrollHeight - pane.clientHeight)),
    start = pane.scrollTop,
    distance = end - start;
  if (Math.abs(distance) < 0.5) {
    pane.scrollTop = end;
    return;
  }
  const duration = Math.max(320, Math.min(700, 250 + Math.sqrt(Math.abs(distance)) * 10));
  const interruptions = ["wheel", "touchstart", "pointerdown", "keydown"],
    previous = pane.style.scrollBehavior;
  pane.style.scrollBehavior = "auto";
  let frame = 0,
    started: number | null = null,
    stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    pane.style.scrollBehavior = previous;
    for (const event of interruptions) pane.removeEventListener(event, stop);
    if (scrollAnimations.get(pane) === stop) scrollAnimations.delete(pane);
  };
  const step = (now: number) => {
    if (stopped || !pane.isConnected) {
      stop();
      return;
    }
    if (started === null) started = now;
    const t = Math.min(1, (now - started) / duration),
      eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    pane.scrollTop = start + distance * eased;
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  scrollAnimations.set(pane, stop);
  for (const event of interruptions) pane.addEventListener(event, stop, { passive: true });
  frame = requestAnimationFrame(step);
}
function MetricFormula({ k }: { k: MetricKey }) {
  const def = defs[k];
  const formula = (
    <>
      <div className="v1-formula">
        {def.formula.map((tex, i) => (
          <Formula key={i} tex={tex} />
        ))}
      </div>
      <div className="v1-formula-defs formula-defs" aria-label="수식 변수 설명">
        {def.variables.map(([tex, description]) => (
          <div className="formula-def" key={tex}>
            <span className="formula-def-symbol">
              <Formula tex={tex} block={false} />
            </span>
            <span className="formula-def-text">{description}</span>
          </div>
        ))}
      </div>
    </>
  );
  return k === "cycles" ? (
    <>
      <CycleProcedure />
      <details className="v1-cycle-definition">
        <summary>
          수학적 정의 <Icon name="down" />
        </summary>
        {formula}
      </details>
    </>
  ) : (
    formula
  );
}
const analysisLimitTranslations: Record<string, string> = {
  "Static calls/classes are lower bounds, not runtime call graph":
    "함수 호출 및 클래스 참조는 정적 분석으로 확인된 관계만 집계합니다. 실행 중에 발생하는 모든 관계를 나타내지는 않습니다.",
  "Missing or ambiguous scores are not measured":
    "측정값이 누락되거나 확정할 수 없는 경우 미측정으로 표시합니다.",
  "Complexity rule reports function position and score; individual increments are not asserted":
    "순환 복잡도 검사 결과에는 함수 위치와 총점이 제공됩니다. 도구가 반환하지 않은 개별 증가분은 추정하지 않습니다.",
  "Scope limited to TypeScript/TSX under src; unresolved dynamic calls excluded":
    "분석 범위는 src 아래의 TypeScript/TSX 파일입니다. 정적으로 확인할 수 없는 동적 호출은 제외합니다.",
  "Validation fixture is not production history":
    "검증용 소스의 검사 결과이며 운영 프로젝트의 품질 이력이 아닙니다.",
};
const toolDisplay: Record<string, string> = {
  "dependency-cruiser + graph calculation": "dependency-cruiser · 그래프 계산",
  "source physical lines": "소스 코드 물리적 줄 수",
  "TypeScript AST control nesting": "TypeScript AST · 제어 구조 중첩",
  "TypeScript static calls": "TypeScript · 정적 함수 호출",
  "TypeScript static class references": "TypeScript · 정적 클래스 참조",
};
function MetricReference({ k, tool }: { k: MetricKey; tool?: string }) {
  const c = defs[k];
  return (
    <div className="v1-reference">
      <h4>측정 정의 및 출처</h4>
      {tool && (
        <p className="v1-measure-tool">
          <b>측정 도구</b> · {toolDisplay[tool] || tool}
        </p>
      )}
      <p>{c.definition}</p>
      {c.links.map(([label, url]) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {label} ↗
        </a>
      ))}
    </div>
  );
}
function Impact({ k }: { k: MetricKey }) {
  const c = defs[k],
    neutral = c.target === undefined;
  return (
    <div className={"v1-impact" + (neutral ? " neutral" : "")}>
      <h4>{neutral ? "해석 및 잠재 영향" : "품질 저하 시 영향"}</h4>
      <p>{c.impact}</p>
    </div>
  );
}
function Policy({ k }: { k: MetricKey }) {
  const c = defs[k];
  return (
    <Section title="품질 판정 기준">
      <div className="v1-policy">
        <b>{c.target === undefined ? "고정 목표 없음" : "권장 목표 " + target(k)}</b>
        <span>{c.policy}</span>
      </div>
      <ThresholdRanges k={k} />
      <div className="v1-reference v1-threshold-reference">
        <h4>목표치 근거 및 출처</h4>
        <p>{c.threshold}</p>
        {c.thresholdLinks.map(([label, url]) => (
          <a key={url} href={url} rel="noreferrer" target="_blank">
            {label} ↗
          </a>
        ))}
      </div>
    </Section>
  );
}
function Definition({ k }: { k: MetricKey }) {
  const c = defs[k];
  return (
    <>
      <div className="matrix-ref-scope">
        제공 범위{" "}
        {kinds
          .filter((t) => support[t].includes(k))
          .map((t) => (
            <span key={t}>{kindLabel[t]}</span>
          ))}
      </div>
      <Section title="지표 개념">
        <p>{c.meaning}</p>
        <Impact k={k} />
      </Section>
      <Section title={k === "cycles" ? "측정 방식" : "계산 공식"}>
        <MetricFormula k={k} />
        <MetricReference k={k} />
      </Section>
      <Policy k={k} />
    </>
  );
}
function Matrix({
  kind,
  onBack,
  onInfo,
}: {
  kind: Scope["kind"];
  onBack: () => void;
  onInfo: (k: MetricKey) => void;
}) {
  return (
    <div className="v1-fullpage">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>범위별 제공 지표</h1>
        <p>현재 선택 범위가 강조됩니다. 지표는 선택 범위에 맞게 자동으로 바뀝니다.</p>
      </header>
      <main className="v1-page-content">
        <div className="v1-matrix-legend">
          <span className="good">✓ 제공</span> <span>— 지원하지 않음</span>
          <span>지원하더라도 데이터가 없으면 미측정 표시</span>
        </div>
        <table className="v1-matrix">
          <thead>
            <tr>
              <th>
                전체 제공 지표{" "}
                <strong>
                  총 {metricKeys.length}
                  <small>개</small>
                </strong>
              </th>
              {kinds.map((t) => (
                <th className={kind === t ? "active-column" : ""} key={t}>
                  {kindLabel[t]}
                  <strong>
                    {support[t].length}
                    <small>개</small>
                  </strong>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <React.Fragment key={g.name}>
                <tr className="v1-matrix-group">
                  <td colSpan={6}>{g.name}</td>
                </tr>
                {g.keys.map((k) => (
                  <tr key={k}>
                    <td>
                      {defs[k].label}
                      <button
                        className="v1-info"
                        data-info-metric={k}
                        aria-label={defs[k].label + " 지표 설명"}
                        onClick={() => onInfo(k)}
                      >
                        <Icon name="info" />
                      </button>
                      {k === "coverage" && <small>라인 · 구문 · 함수 · 분기</small>}
                    </td>
                    {kinds.map((t) => (
                      <td key={t} className={kind === t ? "active-column" : ""}>
                        {support[t].includes(k) ? <span className="good">✓</span> : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
function Reference({ k, onBack }: { k: MetricKey; onBack: () => void }) {
  return (
    <div className="v1-fullpage">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>{defs[k].label}</h1>
        <p>지표 설명 및 기준</p>
      </header>
      <main className="v1-page-content">
        <Definition k={k} />
      </main>
    </div>
  );
}
function Toolbar({
  store,
  branch,
  setBranch,
  onMatrix,
  onRun,
}: {
  store: DataStore;
  branch: string;
  setBranch: (b: string) => void;
  onMatrix: () => void;
  onRun: () => void;
}) {
  return (
    <header className="top">
      <div className="brand">
        <span className="brand-icon">
          <Icon name="chart" />
        </span>
        <span>Code Quality Dashboard</span>
        {store.mode === "verification" && (
          <span
            className={
              "fixture-label" + (store.branches.find((b) => b.name === branch)?.demo ? " demo" : "")
            }
          >
            {store.branches.find((b) => b.name === branch)?.demo
              ? "목데이터 · UI 검증용"
              : "실제 검사 · 검증용"}
          </span>
        )}
      </div>
      <div className="top-right">
        <button className="v1-run-details" onClick={onRun}>
          <Icon name="info" /> 분석 정보
        </button>
        <label className="branch-select-wrap top-branch-select">
          <span className="branch-select-icon">
            <Icon name="branch" />
          </span>
          <select
            aria-label="분석 브랜치 선택"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
          >
            {store.branches.map((b) => (
              <option key={b.name} value={b.name}>
                {b.name}
                {b.demo ? " · 목데이터" : ""}
                {b.status === "merged" ? " · 병합 완료" : b.status === "deleted" ? " · 삭제됨" : ""}
              </option>
            ))}
          </select>
          <span className="branch-select-caret" />
        </label>
        <button className="matrix-open" onClick={onMatrix}>
          ▦ 범위별 지표
        </button>
      </div>
    </header>
  );
}
function RunInfo({ report, onBack }: { report: Report; onBack: () => void }) {
  const a = report.snapshot.analysis,
    v =
      (a.versions as { dependencies?: Record<string, { version: string }> } | null)?.dependencies ||
      {};
  return (
    <div className="v1-fullpage">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>분석 정보</h1>
        <p>
          {report.snapshot.analysis.demo ? "목데이터 · " : ""}
          {reportLabel(report)} · {report.branch} · {report.commit?.slice(0, 7)}
        </p>
      </header>
      <main className="v1-page-content">
        <Section title="분석 실행">
          <div className="v1-inputs">
            {[
              ["분석 범위", a.scope],
              ["측정 일시", dateLabel(a.measuredAt)],
              ["실행 ID", a.runId || "미수집"],
              ["SonarQube", a.sonarVersion || "미수집"],
              ["Sonar 프로파일", a.sonarProfile || "미수집"],
              [
                "데이터 유형",
                a.demo
                  ? "목데이터 · 가상 시나리오"
                  : a.mode === "verification"
                    ? "검증 전용"
                    : "정식 분석",
              ],
            ].map(([k, v]) => (
              <div className="v1-input" key={k}>
                <span>{k}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
        </Section>
        <Section title="검사별 상태">
          <div className="v1-evidence-list">
            {Object.entries(a.tools).map(([k, v]) => (
              <div className="v1-evidence-row" key={k}>
                <b>{k}</b>
                <div>
                  <small>{v.reason || "검사 결과 수집 완료"}</small>
                </div>
                <Badge
                  state={v.status === "success" ? "good" : "bad"}
                  label={a.demo ? "예시" : v.status === "success" ? "성공" : "실패"}
                />
              </div>
            ))}
          </div>
        </Section>
        <Section title="검사 도구 버전">
          <div className="v1-inputs">
            {Object.entries(v).map(([k, v]) => (
              <div className="v1-input" key={k}>
                <span>{k}</span>
                <b>{v.version}</b>
              </div>
            ))}
          </div>
        </Section>
        {a.limitations.length > 0 && (
          <Section title="분석 범위 및 한계">
            <ul className="v1-analysis-limits">
              {[
                ...new Set(
                  a.limitations
                    .filter((l) => !a.demo || l !== "Validation fixture is not production history")
                    .map((l) => analysisLimitTranslations[l] || l),
                ),
              ].map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </Section>
        )}
      </main>
    </div>
  );
}
type Screen =
  | { type: "matrix" }
  | { type: "reference"; key: MetricKey; from: "matrix" | "main" }
  | { type: "source"; evidence: Evidence }
  | { type: "run" }
  | null;
export function Dashboard({ store }: { store: DataStore }) {
  const [currentBranch, setCurrentBranch] = useState(() => initialBranch(store));
  const branch = currentBranch.name;
  const [loadMessage, setLoadMessage] = useState("");
  const loading = useRef(false);
  const [view, setView] = useState(() => fullReport(currentBranch.reports.at(-1)!)),
    [selectedId, setSelectedId] = useState("root"),
    [currentKey, setCurrentKey] = useState<MetricKey>(() => firstMetric("root")),
    [provider, setProvider] = useState<Provider>("v8"),
    [coverage, setCoverage] = useState<CoverageKind>("lines"),
    [expanded, setExpanded] = useState(new Set(["root", "dir:src"])),
    [search, setSearch] = useState(""),
    [screen, setScreen] = useState<Screen>(null),
    [scrolled, setScrolled] = useState(false),
    [baselines, setBaselines] = useState<Record<string, string | null>>(() => {
      try {
        return JSON.parse(localStorage.getItem("quality-v1-baselines") || "{}");
      } catch {
        return {};
      }
    });
  const snapshot = view.snapshot;
  const scope =
    snapshot.scopes.find((s) => s.id === selectedId) ||
    snapshot.scopes.find((s) => s.id === "root")!;
  const key = support[scope.kind].includes(currentKey) ? currentKey : firstMetric(scope.kind);
  const m = metric(scope, key, provider, coverage);
  const def = defs[key];
  const baseline = currentBranch.reports.some((r) => r.id === baselines[branch])
    ? baselines[branch]
    : null;
  const previous = baseline
    ? currentBranch.reports.find((r) => r.id === baseline)
    : currentBranch.reports[currentBranch.reports.findIndex((r) => r.id === view.id) - 1];
  const main = useRef<HTMLElement>(null),
    detail = useRef<HTMLElement>(null),
    cards = useRef<HTMLDivElement>(null);
  const sourceReturn = useRef<{ top: number; focus: HTMLElement | null } | null>(null);
  const matrixReturn = useRef<{ top: number; key: MetricKey } | null>(null);
  const [fallback, setFallback] = useState("");
  const st = status(m, key);
  const setBaseline = (id: string | null) => {
    setBaselines((old) => {
      const next = { ...old, [branch]: id };
      try {
        localStorage.setItem("quality-v1-baselines", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const tree = useMemo(() => createTree(snapshot), [snapshot]);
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
    if (loading.current) return;
    loading.current = true;
    setLoadMessage("분석 결과를 불러오는 중…");
    try {
      const value = await load();
      apply(value);
      setLoadMessage("");
    } catch (e) {
      setLoadMessage(e instanceof Error ? e.message : "분석을 불러올 수 없습니다.");
    } finally {
      loading.current = false;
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
    if (b === branch) return;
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
    setCurrentBranch(next);
    latestSelection.current = null;
    try {
      localStorage.setItem("quality-v1-branch-" + (next.demo ? "demo" : "actual"), b);
      const url = new URL(location.href);
      if (next.demo) url.searchParams.set("demo", "1");
      else url.searchParams.delete("demo");
      window.history.replaceState(null, "", url);
    } catch {}
    restoreScope(fullReport(next.reports.at(-1)!), scope, snapshot, expanded, key);
  }
  const closeScreen = () => {
    if (screen?.type === "reference" && screen.from === "matrix") {
      setScreen({ type: "matrix" });
      requestAnimationFrame(() => {
        const ret = matrixReturn.current,
          page = document.querySelector<HTMLElement>(".v1-fullpage");
        if (ret && page) {
          page.scrollTop = ret.top;
          page
            .querySelector<HTMLElement>('[data-info-metric="' + ret.key + '"]')
            ?.focus({ preventScroll: true });
          matrixReturn.current = null;
        }
      });
      return;
    }
    setScreen(null);
    requestAnimationFrame(() => {
      const ret = sourceReturn.current;
      if (ret) {
        main.current?.scrollTo({ top: ret.top, behavior: "instant" });
        ret.focus?.focus({ preventScroll: true });
        sourceReturn.current = null;
      }
    });
  };
  const openOverlay = (next: Screen) => {
    if (main.current) scrollAnimations.get(main.current)?.();
    sourceReturn.current = {
      top: main.current?.scrollTop || 0,
      focus: document.activeElement instanceof HTMLElement ? document.activeElement : null,
    };
    setScreen(next);
  };
  useEffect(() => {
    if (!screen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeScreen();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [screen]);
  const openEvidence = (e: Evidence) => openOverlay({ type: "source", evidence: e });
  const scrollTo = (el: HTMLElement | null) => {
    const pane = main.current;
    if (pane && el)
      scrollPaneTo(
        pane,
        pane.scrollTop + el.getBoundingClientRect().top - pane.getBoundingClientRect().top - 18,
      );
  };
  const metricSelect = (k: MetricKey) => {
    setCurrentKey(k);
    requestAnimationFrame(() => scrollTo(detail.current));
  };
  const statuses = support[scope.kind].map((k) => status(metric(scope, k, provider, coverage), k));
  const scopeStatus = statuses.includes("bad")
    ? "bad"
    : statuses.includes("warn")
      ? "warn"
      : statuses.includes("good")
        ? "good"
        : "neutral";
  const scMetrics = support[scope.kind].map((k) => metric(scope, k, provider, coverage));
  const scopeFiles = new Set(scope.paths || [scopePath(scope)]);
  const fns = snapshot.functions.filter((f) => scopeFiles.has(f.location.path));
  const sourceLines = useMemo(() => {
    const fileIndex = new Map(snapshot.files.map((f) => [f.path, f]));
    let total = 0;
    for (const path of scope.paths || [scopePath(scope)]) {
      const f = fileIndex.get(path),
        lines = f && fileLines(f);
      if (lines === undefined) return null;
      total += lines;
    }
    return total;
  }, [snapshot, scope]);
  const methods = snapshot.classes.find((c) => c.id === scope.id)?.methods || [],
    methodLines = methods.map(
      (id) => snapshot.scopes.find((s) => s.id === id)?.metrics.lines?.value,
    ),
    classLines = methodLines.every((n) => typeof n === "number")
      ? methodLines.reduce<number>((a, b) => a + (b || 0), 0)
      : null;
  const failed = Object.values(snapshot.analysis.tools).filter(
    (t) => t.status !== "success",
  ).length;
  const summary = key === "coverage" ? "테스트 커버리지 · " + coverageLabel[coverage] : def.label;
  return (
    <>
      <div className={screen ? "v1-hidden" : ""}>
        <Toolbar
          store={store}
          branch={branch}
          setBranch={switchBranch}
          onMatrix={() => openOverlay({ type: "matrix" })}
          onRun={() => openOverlay({ type: "run" })}
        />
        {loadMessage && (
          <div role="status" className="v1-notice">
            {loadMessage}
          </div>
        )}
        <div className="layout">
          <Explorer
            snapshot={snapshot}
            selected={scope}
            expanded={expanded}
            search={search}
            setSearch={setSearch}
            select={(s) => select(s, true)}
            toggle={toggleTree}
            collapse={() => {
              setExpanded(new Set());
              setSelectedId("root");
              setCurrentKey(firstMetric("root"));
              setSearch("");
              setFallback("");
              scrollPaneTo(main.current, 0);
            }}
            provider={provider}
            coverage={coverage}
          />
          <main
            className="main"
            ref={main}
            onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 400)}
          >
            {currentBranch.demo && (
              <div className="v1-notice v1-demo-notice">
                <b>목데이터 이력</b> · 그래프와 PR 비교를 확인하기 위한 가상 시나리오입니다. 실제
                검사 이력에는 포함되지 않습니다.{" "}
                <button onClick={() => switchBranch(store.branches.find((b) => !b.demo)!.name)}>
                  실제 검증 결과 보기
                </button>
              </div>
            )}
            {failed > 0 && (
              <div className="v1-notice">
                <b>부분 측정</b> · 검사 {failed}개 실패 · 관련 지표는 미측정으로 표시됩니다.{" "}
                <button onClick={() => openOverlay({ type: "run" })}>분석 정보 보기</button>
              </div>
            )}
            {view.id !== currentBranch.reports.at(-1)?.id && (
              <div className="snapshot-banner">
                <div className="snapshot-banner-main">
                  <div className="snapshot-meta">
                    <span className="snapshot-badge">과거 시점</span>
                    <strong>
                      {dateLabel(view.date)} · {reportLabel(view)}
                    </strong>
                    <code>{view.commit || "커밋 미수집"}</code>
                  </div>
                  <p>{view.title}</p>
                </div>
                <button
                  className="snapshot-return"
                  onClick={() => openReport(currentBranch.reports.at(-1)!)}
                >
                  최신 분석으로 돌아가기
                </button>
              </div>
            )}
            {fallback && <p className="v1-notice">{fallback}</p>}
            <div className="scope">
              <div>
                <div className="breadcrumbs">
                  {scopePath(scope) || "Repository"}
                  {scope.kind === "fn" || scope.kind === "class" ? " / " + scopeName(scope) : ""}
                </div>
                <h1>
                  {scopeName(scope)} <span className="scope-tag">{kindLabel[scope.kind]}</span>
                </h1>
                <div className="scope-meta">
                  {scope.kind === "fn" ? (
                    <span>{num(scope.metrics.lines?.value)}줄</span>
                  ) : scope.kind === "class" ? (
                    <>
                      <span>{num(scope.metrics.methodCount?.value)}개 메서드</span>
                      <span>{classLines == null ? "미측정" : num(classLines) + "줄 (메서드)"}</span>
                    </>
                  ) : (
                    <>
                      {scope.kind !== "file" && <span>{scopeFiles.size}개 파일</span>}
                      <span>
                        {num(scope.kind === "file" ? scope.metrics.fileLines?.value : sourceLines)}
                        줄
                      </span>
                      <span>{fns.length}개 함수</span>
                    </>
                  )}
                  <span>{view.commit?.slice(0, 7) || "커밋 미수집"}</span>
                </div>
              </div>
              <div className="scope-badge">
                <Badge state={scopeStatus} label={statusLabel[scopeStatus]} />
                <div className="scope-count">제공 지표 {scMetrics.length}개</div>
                <div className="scope-measured">
                  측정 {scMetrics.filter((x) => x?.status === "measured").length}개 · 미측정{" "}
                  {scMetrics.filter((x) => x?.status === "not_measured").length}개 · 해당 없음{" "}
                  {scMetrics.filter((x) => x?.status === "not_applicable").length}개
                </div>
              </div>
            </div>
            <div ref={cards} id="metrics">
              <div className="section-header">
                <h2>품질 지표</h2>
                <small>
                  {previous
                    ? baseline
                      ? "기준선 대비"
                      : "직전 분석 대비"
                    : store.mode === "verification"
                      ? "최초 검증 결과 · 비교값 없음"
                      : "최초 분석 · 비교값 없음"}
                </small>
              </div>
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
                                className={"metric " + (key === k ? "active" : "")}
                                aria-pressed={key === k}
                                title={def.desc}
                                onClick={() => metricSelect(k)}
                              >
                                <div className="metric-head">
                                  <span className="metric-label">
                                    {k === "coverage"
                                      ? "커버리지 · " + coverageLabel[coverage]
                                      : def.label}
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
                                  <span>
                                    {target(k) === "고정 목표 없음"
                                      ? target(k)
                                      : "목표 " + target(k)}
                                  </span>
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
            </div>
            <section ref={detail} data-metric={key} className="v1-detail detail" id="detail">
              <div className="v1-detail-head">
                <div>
                  <div className="v1-detail-title">
                    <h2>{summary}</h2>
                    <button
                      className="v1-info"
                      aria-label={summary + " 설명 및 기준"}
                      onClick={() => openOverlay({ type: "reference", key, from: "main" })}
                    >
                      <Icon name="info" />
                    </button>
                  </div>
                  <div className="v1-summary">
                    <strong className={st}>
                      {num(m?.value, key)}
                      <small>{m?.value != null ? def.unit : ""}</small>
                    </strong>
                    <div className={def.target === undefined ? "no-target" : ""}>
                      {def.target !== undefined && <small>권장 목표</small>}
                      <b>{target(key)}</b>
                    </div>
                  </div>
                </div>
                <div className="v1-detail-meta">
                  <Badge
                    state={st}
                    label={
                      m?.status === "not_measured"
                        ? "미측정"
                        : m?.status === "not_applicable"
                          ? "해당 없음"
                          : statusLabel[st]
                    }
                  />
                  <small>
                    {branch} · {view.commit?.slice(0, 7)}
                  </small>
                </div>
              </div>
              <div className="v1-detail-body">
                {key === "coverage" && (
                  <div className="v1-coverage">
                    <div className="v1-heading-row">
                      <h3>측정 방식</h3>
                      <div className="segment">
                        {(["v8", "istanbul"] as Provider[]).map((p) => (
                          <button
                            key={p}
                            onClick={() => setProvider(p)}
                            className={p === provider ? "active" : ""}
                          >
                            {p === "v8" ? "V8" : "Istanbul"}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="v1-coverage-tiles">
                      {coverageKinds.map((c) => {
                        const v = metric(scope, "coverage", provider, c);
                        return (
                          <button
                            key={c}
                            onClick={() => setCoverage(c)}
                            className={c === coverage ? "active" : ""}
                          >
                            <span>{coverageLabel[c]} 커버리지</span>
                            <b className={status(v, key)}>{displayValue(v, key)}</b>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <Section title="지표 개요">
                  <p>{def.meaning}</p>
                  <Impact k={key} />
                </Section>
                <History
                  reports={currentBranch.reports}
                  view={view}
                  scope={scope}
                  keyName={key}
                  provider={provider}
                  coverage={coverage}
                  baseline={baseline}
                  setBaseline={setBaseline}
                  openReport={openReport}
                  branch={branch}
                  branches={store.branches}
                  switchBranch={switchBranch}
                />
                <Diagnostics
                  key={"diagnostics:" + scope.id + "-" + key + "-" + provider + "-" + coverage}
                  report={view}
                  reference={previous}
                  latest={view.id === currentBranch.reports.at(-1)?.id}
                  baseline={!!baseline}
                  scope={scope}
                  k={key}
                  provider={provider}
                  coverage={coverage}
                  select={select}
                  open={openEvidence}
                />
                <Section title={key === "cycles" ? "측정 방식" : "계산 공식"}>
                  <MetricFormula k={key} />
                  <MetricReference k={key} tool={m?.tool} />
                </Section>
                <EvidencePanel
                  key={"evidence:" + scope.id + "-" + key + "-" + provider + "-" + coverage}
                  snapshot={snapshot}
                  report={view}
                  scope={scope}
                  m={m}
                  keyName={key}
                  provider={provider}
                  coverage={coverage}
                  open={openEvidence}
                  select={select}
                />
                <Policy k={key} />
              </div>
            </section>
            <p className="footnote">
              {currentBranch.demo
                ? "가상 PR 및 목데이터입니다. 실제 검사 결과가 아닙니다."
                : store.mode === "verification"
                  ? "검증용 소스의 실제 검사 결과입니다. 운영 프로젝트의 품질 이력과 분리합니다."
                  : "분석 시점의 기록된 검사 결과를 표시합니다."}
            </p>
          </main>
        </div>
        {scrolled && (
          <button
            className="v1-floating"
            aria-label="지표 선택으로 돌아가기"
            title="지표 선택으로 돌아가기"
            onClick={() => scrollTo(cards.current)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 19V5m-6 6 6-6 6 6" />
            </svg>
          </button>
        )}
      </div>
      {screen?.type === "matrix" && (
        <Matrix
          kind={scope.kind}
          onBack={closeScreen}
          onInfo={(k) => {
            matrixReturn.current = {
              top: document.querySelector<HTMLElement>(".v1-fullpage")?.scrollTop || 0,
              key: k,
            };
            setScreen({ type: "reference", key: k, from: "matrix" });
          }}
        />
      )}
      {screen?.type === "reference" && <Reference k={screen.key} onBack={closeScreen} />}
      {screen?.type === "source" && (
        <SourcePage
          evidence={screen.evidence}
          report={view}
          scope={scope}
          keyName={key}
          provider={provider}
          coverage={coverage}
          onBack={closeScreen}
        />
      )}
      {screen?.type === "run" && <RunInfo report={view} onBack={closeScreen} />}
    </>
  );
}
function App() {
  const [data, setData] = useState<DataStore | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const response = await fetch("./data/index.json");
        if (!response.ok) throw Error("분석 이력 파일을 읽을 수 없습니다.");
        const manifest = (await response.json()) as Manifest;
        checkManifest(manifest, import.meta.env.PROD);
        if (manifest.mode === "analysis") {
          const data = await publishedStore(manifest);
          if (mounted) setData(data);
          return;
        }
        const cache = new Map<string, Promise<ReturnType<typeof validateSnapshot>>>();
        const load = (file: string) => {
          if (!cache.has(file))
            cache.set(
              file,
              (async () => {
                const res = await fetch("./data/" + file);
                if (!res.ok) throw Error("분석 파일을 불러올 수 없습니다. " + file);
                return validateSnapshot(await res.json());
              })(),
            );
          return cache.get(file)!;
        };
        const branches = await Promise.all(
          manifest.branches.map(async (b) => ({
            name: b.name,
            status: b.status,
            demo: b.demo,
            reports: (
              await Promise.all(
                b.reports.map(async (r) => {
                  const template = await load(r.file);
                  if (Boolean(template.analysis.demo) !== Boolean(b.demo))
                    throw Error("실제 데이터와 목데이터 구분이 일치하지 않습니다.");
                  if (template.analysis.mode !== manifest.mode)
                    throw Error("정식 및 검증 이력은 함께 표시할 수 없습니다.");
                  if (r.demoTemplate && !b.demo)
                    throw Error("목데이터 템플릿은 검증 이력에서만 사용할 수 있습니다.");
                  const snapshot = r.demoTemplate
                    ? {
                        ...template,
                        analysis: {
                          ...template.analysis,
                          commit: r.commit,
                          branch: b.name,
                          measuredAt: r.date,
                          generatedAt: r.date,
                          runId: null,
                          limitations: [
                            ...template.analysis.limitations,
                            "가상 이력은 검증용 시나리오 템플릿을 재사용합니다.",
                          ],
                        },
                      }
                    : template;
                  return { ...r, branch: b.name, snapshot };
                }),
              )
            ).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)),
          })),
        );
        if (!branches.length || branches.some((b) => !b.reports.length))
          throw Error("분석 결과 없음");
        if (mounted) setData({ mode: manifest.mode, branches });
      } catch (e) {
        if (mounted) setError(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);
  return error ? (
    <div className="v1-start">
      <h1>분석 결과를 열 수 없습니다.</h1>
      <p>{error}</p>
      <button className="v1-primary" onClick={() => location.reload()}>
        다시 시도
      </button>
    </div>
  ) : data ? (
    <Dashboard store={data} />
  ) : (
    <div className="v1-start">품질 분석 결과를 불러오는 중…</div>
  );
}
if (typeof document !== "undefined") {
  const root = document.getElementById("root");
  if (root) createRoot(root).render(<App />);
}
