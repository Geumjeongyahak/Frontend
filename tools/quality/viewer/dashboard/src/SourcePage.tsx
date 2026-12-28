import { useEvaluation } from "./Evaluation";
import { useEffect, useRef, useState } from "react";
import { useSource, SourceStatus } from "./useSource";
import {
  displayValue,
  metric,
  scopeName,
  scopePath,
  statusLabel,
  snapshotIndex,
  type CoverageKind,
  type Provider,
  type Report,
  type Scope,
  type MetricKey,
} from "./model";
import { Back, Badge, Icon, Section } from "./ui";
import { rangeLabel, highlightCodeLine } from "./Relation";
import { RelationPage, DuplicatePage } from "./RelationPage";
import { basename, type Evidence } from "./evidence-data";
type SourcePageProps = {
  evidence: Evidence;
  report: Report;
  scope: Scope;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  onBack: () => void;
};
export function SourcePage(props: SourcePageProps) {
  return props.evidence.duplication ? (
    <DuplicatePage
      blocks={props.evidence.duplication}
      report={props.report}
      scope={props.scope}
      onBack={props.onBack}
    />
  ) : props.evidence.relation ? (
    <RelationPage
      relation={props.evidence.relation}
      report={props.report}
      scope={props.scope}
      keyName={props.keyName}
      onBack={props.onBack}
    />
  ) : (
    <SingleSourcePage {...props} />
  );
}
function SingleSourcePage({
  evidence,
  report,
  scope,
  keyName,
  provider,
  coverage,
  onBack,
}: SourcePageProps) {
  const { defs, status, target } = useEvaluation(report);
  const snapshot = report.snapshot,
    path = evidence.path || "";
  const { source, state, retry } = useSource(report, path);
  const code = source?.replace(/\r\n/g, "\n").split("\n") || [];
  if (code.at(-1) === "") code.pop();
  const first = evidence.startLine,
    end = evidence.endLine || first;
  const pageRef = useRef<HTMLDivElement>(null),
    codeRef = useRef<HTMLDivElement>(null),
    [expanded, setExpanded] = useState(true);
  const entity =
    (evidence.scopeId ? snapshotIndex(snapshot).scopes.get(evidence.scopeId) : undefined) ||
    snapshot.scopes.find(
      (sc) =>
        sc.kind === "fn" &&
        scopePath(sc) === path &&
        scopeName(sc) === evidence.title &&
        first != null &&
        sc.location?.startLine != null &&
        first >= sc.location.startLine &&
        first <= (sc.location.endLine ?? sc.location.startLine),
    ) ||
    snapshot.scopes.find((sc) => sc.kind === "file" && scopePath(sc) === path);
  const sourceTitle = entity ? scopeName(entity) : path ? basename(path) : evidence.title;
  const kind = entity?.kind || "file",
    metricKey: MetricKey =
      kind === "fn"
        ? keyName === "ccMax"
          ? "cc"
          : keyName === "cogMax"
            ? "cog"
            : keyName
        : kind === "class" && keyName === "lcomMax"
          ? "lcom4"
          : keyName;
  const measured = entity ? metric(entity, metricKey, provider, coverage) : undefined;
  const showValue =
    !!evidence.value ||
    (keyName === "coverage" && kind === "file") ||
    (entity?.id === scope.id && measured?.status === "measured");
  const value =
    showValue &&
    (evidence.value ||
      (measured?.status === "measured" ? displayValue(measured, metricKey) : null));
  const metricLabel =
    metricKey === "coverage"
      ? "테스트 커버리지 · " +
        { lines: "라인", statements: "구문", functions: "함수", branches: "분기" }[coverage]
      : defs[metricKey].label;
  const range = rangeLabel(first, end) || "파일 단위";
  const position = (animate = false) => {
    const page = pageRef.current,
      pane = codeRef.current;
    if (!page || !pane) return;
    const line = pane.querySelector<HTMLElement>(".v1-code-line.highlighted");
    // Keep the file summary visible on entry if the evidence is already on screen.
    if (!animate && !line) return;
    const destination = line || pane.querySelector<HTMLElement>(".v1-code-line") || pane;
    const bounds = destination.getBoundingClientRect(),
      viewport = page.getBoundingClientRect(),
      headerBottom = page.querySelector("header")?.getBoundingClientRect().bottom ?? viewport.top;
    if (!animate && bounds.top >= headerBottom + 8 && bounds.bottom <= viewport.bottom - 12) return;
    page.scrollTo({
      top: Math.max(0, page.scrollTop + bounds.top - headerBottom - 16),
      behavior:
        animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "smooth"
          : "instant",
    });
  };
  useEffect(() => {
    if (!expanded) return;
    const frame = requestAnimationFrame(() => position());
    return () => cancelAnimationFrame(frame);
  }, [expanded, first, path, source]);

  return (
    <div ref={pageRef} className="v1-fullpage v1-source-page source-dialog">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <div className="v1-source-title-row">
          <div>
            <h1>
              <Icon name={kind === "dir" ? "folder" : kind === "root" ? "folder" : kind} />
              {sourceTitle}
            </h1>
            {path && path !== sourceTitle && <p>{path}</p>}
          </div>
          <div className="evidence-provenance">
            <div className="evidence-kind">{defs[keyName].label} 근거</div>
            <small>
              {scopePath(scope) || scopeName(scope)} · {report.commit?.slice(0, 7) || "커밋 미수집"}
            </small>
          </div>
        </div>
      </header>
      <main className="v1-page-content">
        <section className="inspector-summary">
          <p className="inspector-description">
            {evidence.title !== sourceTitle && evidence.title !== basename(path)
              ? evidence.title + " · "
              : ""}
            {evidence.description}
          </p>
          {(value || first) && (
            <div className="inspector-facts">
              {value && (
                <div className="inspector-fact inspector-fact--metric">
                  <small>{metricLabel}</small>
                  <div className="inspector-fact-metric-row">
                    <b
                      className={
                        "evidence-measured-value " +
                        (measured?.status === "measured" ? status(measured, metricKey) : "neutral")
                      }
                    >
                      {value}
                    </b>
                    {measured?.status === "measured" && (
                      <Badge
                        state={status(measured, metricKey)}
                        label={statusLabel[status(measured, metricKey)]}
                      />
                    )}
                  </div>
                  {measured?.status === "measured" && defs[metricKey].target !== undefined && (
                    <p className="inspector-fact-target">권장 목표 {target(metricKey)}</p>
                  )}
                </div>
              )}
              {first && (
                <div className="inspector-fact">
                  <small>근거 위치</small>
                  <b>{range}</b>
                </div>
              )}
            </div>
          )}
        </section>
        <Section title="코드 및 측정 정보">
          <section className="inspector-group compact-file-evidence v1-source-group">
            {source !== undefined ? (
              <details className="code-reveal evidence-file-reveal" open={expanded}>
                <summary
                  className="evidence-file-header"
                  onClick={(e) => {
                    e.preventDefault();
                    setExpanded((x) => !x);
                  }}
                  title="파일 코드 펼치기 또는 접기"
                >
                  <span className="evidence-file-icon node-icon node-file">
                    <Icon name="file" />
                  </span>
                  <span className="evidence-file-identity">
                    <b>{basename(path)}</b>
                    {path !== basename(path) && <span className="evidence-file-path">{path}</span>}
                  </span>
                  <span className="evidence-file-meta">
                    <span className="evidence-file-range">
                      <span className={first ? "evidence-line-range" : "context-line-range"}>
                        {first ? range + " · 근거 위치" : "파일 전체 원문"}
                      </span>
                      <span className="context-line-range">{code.length}줄</span>
                    </span>
                  </span>
                  <span className="ev-chevron" aria-hidden="true">
                    <Icon name="right" />
                  </span>
                </summary>
                {expanded && (
                  <div className="code-content">
                    <div className="source-box">
                      <div
                        ref={codeRef}
                        className="source-code v1-source-code"
                        tabIndex={0}
                        aria-label={path + " 전체 코드"}
                      >
                        {code.map((line, i) => (
                          <div
                            className={
                              "v1-code-line" +
                              (first && i + 1 >= first && i + 1 <= (end || first)
                                ? " highlighted"
                                : "")
                            }
                            key={i}
                          >
                            <span>{i + 1}</span>
                            <code>{highlightCodeLine(line)}</code>
                          </div>
                        ))}
                      </div>
                      <div className="source-footer">
                        <button className="source-jump" onClick={() => position(true)}>
                          {first ? "근거 위치로 이동" : "시작 위치로 이동"}
                        </button>
                      </div>
                    </div>
                    <p className="source-note">
                      <i />
                      <span>
                        {first
                          ? "강조된 줄은 측정 근거이며 나머지는 전체 원문의 문맥입니다."
                          : "별도 강조 위치 없이 해당 시점에 수집된 파일 원문을 표시합니다."}
                      </span>
                    </p>
                  </div>
                )}
              </details>
            ) : (
              <div className="evidence-file-header evidence-file-unavailable">
                <span className="evidence-file-icon">
                  <Icon name="file" />
                </span>
                <span className="evidence-file-identity">
                  <b>{basename(path)}</b>
                  <span className="evidence-file-path">{path}</span>
                </span>
                <span className="evidence-file-meta">
                  <SourceStatus state={state} retry={retry} />
                </span>
              </div>
            )}
          </section>
        </Section>
      </main>
    </div>
  );
}
