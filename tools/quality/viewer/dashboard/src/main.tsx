import { MigrationVerification } from "./MigrationVerification";
import { ArchitectureInspector } from "./ArchitectureInspector";
import migrationData from "virtual:migration-data";
import { EvaluationContext, EvaluationToggle, useEvaluationMode } from "./Evaluation";
import { useCoverageData } from "./useDetailData";
import { BrowserEvidence } from "./BrowserEvidence";
import { RegistryNotice } from "./ReportMetadata";
import { toolVersions } from "./policy";
import { ScopeSummary } from "./ScopeSummary";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { publishedStore } from "./history-data";
import { checkManifest } from "./publication";
import {
  type DataStore,
  type Manifest,
  type Report,
  type Scope,
  type MetricKey,
  type Provider,
  type CoverageKind,
  coverageLabel,
  coverageKinds,
  metric,
  num,
  statusLabel,
  displayValue,
  dateLabel,
  validateSnapshot,
  reportLabel,
} from "./model";
import { Icon, Badge, Back, Section } from "./ui";
import { Explorer } from "./Explorer";
import { History } from "./History";
import { EvidencePanel, SourcePage, type Evidence } from "./Evidence";

import { Diagnostics } from "./Diagnostics";
import "katex/dist/katex.min.css";
import "./legacy.css";
import "./style.css";

import { MetricCards } from "./MetricCards";
import { MetricFormula, MetricReference, Impact, Policy, Matrix, Reference } from "./MetricGuide";
import { useReportNavigation } from "./useReportNavigation";
import { scrollAnimations, scrollPaneTo } from "./scroll";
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
  const [migration, setMigration] = useState(false);
  const [inspector, setInspector] = useState(false);
  const a = report.snapshot.analysis,
    v = toolVersions(a.versions);
  if (migration) return <MigrationVerification onBack={() => setMigration(false)} />;
  if (inspector)
    return (
      <ArchitectureInspector data={migrationData.inspector} onBack={() => setInspector(false)} />
    );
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
        <Section title="아키텍처 탐색">
          <button type="button" onClick={() => setInspector(true)}>
            Architecture Inspector 보기
          </button>
        </Section>
        <Section title="마이그레이션 검증">
          <button type="button" onClick={() => setMigration(true)}>
            마이그레이션 검증 보기
          </button>
        </Section>
        <Section title="분석 실행">
          <div className="v1-inputs">
            {[
              ["측정 범위", report.snapshot.files.length + "개 파일 · " + a.scope],
              ["병합 일시", dateLabel(report.date)],
              ["보고서 생성", dateLabel(a.generatedAt)],
              ["판정 정책", a.policy?.id.slice(0, 12) ?? "미확인"],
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
        <BrowserEvidence analysis={a} />
        <Section title="검사 도구 버전">
          <div className="v1-inputs">
            {Object.entries(v).map(([k, v]) => (
              <div className="v1-input" key={k}>
                <span>{k}</span>
                <b>{v}</b>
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
  | {
      type: "source";
      evidence: Evidence;
      report: Report;
      scope: Scope;
      key: MetricKey;
      provider: Provider;
      coverage: CoverageKind;
    }
  | { type: "run" }
  | null;
export function Dashboard({ store }: { store: DataStore }) {
  const main = useRef<HTMLElement>(null),
    detail = useRef<HTMLElement>(null),
    cards = useRef<HTMLDivElement>(null);

  const {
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
  } = useReportNavigation(store, main);
  const [provider, setProvider] = useState<Provider>("v8"),
    [coverage, setCoverage] = useState<CoverageKind>("lines"),
    [screen, setScreen] = useState<Screen>(null),
    [scrolled, setScrolled] = useState(false),
    [baselines, setBaselines] = useState<Record<string, string | null>>(() => {
      try {
        return JSON.parse(localStorage.getItem("quality-v1-baselines") || "{}");
      } catch {
        return {};
      }
    });
  const coverageData = useCoverageData(view, provider, key === "coverage");
  const m = metric(scope, key, provider, coverage);
  const { evaluation, setCurrent } = useEvaluationMode(view);
  const { defs, status, target } = evaluation;
  const def = defs[key];
  const [, refreshSummaries] = useState(0);
  const onHydrated = useCallback(() => refreshSummaries((n) => n + 1), []);
  const preference = [
    store.repository?.id ?? "local",
    currentBranch.demo ? "demo" : store.mode,
    branch,
  ].join("/");
  const saved =
    baselines[preference] === undefined && !currentBranch.demo
      ? baselines[branch]
      : baselines[preference];
  const baseline = currentBranch.reports.some((r) => r.id === saved) ? saved : null;
  const previous = baseline
    ? currentBranch.reports.find((r) => r.id === baseline)
    : currentBranch.reports[currentBranch.reports.findIndex((r) => r.id === view.id) - 1];
  const sourceReturn = useRef<{ top: number; focus: HTMLElement | null } | null>(null);
  const matrixReturn = useRef<{ top: number; key: MetricKey } | null>(null);
  const st = status(m, key);
  const setBaseline = (id: string | null) => {
    setBaselines((old) => {
      const next = { ...old, [preference]: id };
      try {
        localStorage.setItem("quality-v1-baselines", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const closeScreen = useCallback(() => {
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
  }, [screen]);
  const openOverlay = (next: Screen) => {
    cancelNavigation();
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
  }, [screen, closeScreen]);
  const openEvidence = (e: Evidence) =>
    openOverlay({ type: "source", evidence: e, report: view, scope, key, provider, coverage });
  const scrollTo = (el: HTMLElement | null) => {
    const pane = main.current;
    if (pane && el)
      scrollPaneTo(
        pane,
        pane.scrollTop + el.getBoundingClientRect().top - pane.getBoundingClientRect().top - 18,
      );
  };
  const metricSelect = (k: MetricKey) => {
    chooseMetric(k);
    requestAnimationFrame(() => scrollTo(detail.current));
  };
  const failed = Object.values(snapshot.analysis.tools).filter(
    (t) => t.status !== "success",
  ).length;
  const summary = key === "coverage" ? "테스트 커버리지 · " + coverageLabel[coverage] : def.label;
  return (
    <EvaluationContext.Provider value={evaluation}>
      <div className={screen ? "v1-hidden" : ""}>
        <Toolbar
          store={store}
          branch={branch}
          setBranch={switchBranch}
          onMatrix={() => openOverlay({ type: "matrix" })}
          onRun={() => openOverlay({ type: "run" })}
        />
        <RegistryNotice store={store} />
        {currentBranch.reports.at(-1)?.fallbackFrom && (
          <div role="status" className="v1-notice">
            최신 보고서 조회 실패 · {currentBranch.reports.at(-1)?.commit?.slice(0, 7)} 시점까지
            표시 중 <button onClick={() => location.reload()}>다시 시도</button>
          </div>
        )}
        {loadMessage && (
          <div role="status" className="v1-notice">
            {loadMessage}
          </div>
        )}
        <div className="layout">
          <Explorer
            tree={tree}
            snapshot={snapshot}
            selected={scope}
            expanded={expanded}
            search={search}
            setSearch={setSearch}
            select={(s) => select(s, true)}
            toggle={toggleTree}
            collapse={collapse}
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
            <ScopeSummary view={view} scope={scope} provider={provider} coverage={coverage} />
            <div ref={cards} id="metrics">
              <div className="section-header">
                <h2>품질 지표</h2>
                <EvaluationToggle setCurrent={setCurrent} />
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
              <MetricCards
                view={view}
                scope={scope}
                active={key}
                provider={provider}
                coverage={coverage}
                previous={previous}
                metricSelect={metricSelect}
              />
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
                  key={branch}
                  reports={currentBranch.reports}
                  onHydrated={onHydrated}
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
                  key={
                    "diagnostics:" +
                    view.id +
                    ":" +
                    scope.id +
                    "-" +
                    key +
                    "-" +
                    provider +
                    "-" +
                    coverage
                  }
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
                {coverageData.waiting ? (
                  coverageData.failed ? (
                    <button type="button" onClick={coverageData.retry}>
                      커버리지 근거 다시 시도
                    </button>
                  ) : (
                    <p role="status">커버리지 근거 불러오는 중…</p>
                  )
                ) : (
                  <EvidencePanel
                    key={
                      "evidence:" +
                      view.id +
                      ":" +
                      scope.id +
                      "-" +
                      key +
                      "-" +
                      provider +
                      "-" +
                      coverage
                    }
                    snapshot={coverageData.snapshot}
                    report={view}
                    scope={scope}
                    m={m}
                    keyName={key}
                    provider={provider}
                    coverage={coverage}
                    open={openEvidence}
                    select={select}
                  />
                )}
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
          report={screen.report}
          scope={screen.scope}
          keyName={screen.key}
          provider={screen.provider}
          coverage={screen.coverage}
          onBack={closeScreen}
        />
      )}
      {screen?.type === "run" && <RunInfo report={view} onBack={closeScreen} />}
    </EvaluationContext.Provider>
  );
}
function App() {
  const [data, setData] = useState<DataStore | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const response = await fetch("./data/index.json", { cache: "no-cache" });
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
