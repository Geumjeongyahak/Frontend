import { coverageSummary } from "./coverage-units";
import { cognitiveIssues } from "./cognitive-issues";
import { useMemo, useState } from "react";
import {
  scopeName,
  type Snapshot,
  type Scope,
  type MetricKey,
  type Provider,
  type Report,
  type CoverageKind,
  type Metric,
} from "./model";
import { Icon, Section } from "./ui";
import { cycleGroups, CycleGraphs } from "./Cycles";
import { rangeLabel } from "./Relation";
import { buildVariables, VariableOutline } from "./InputEvidence";
import { Calculation } from "./Calculation";
import { basename, collectEvidence, type Evidence } from "./evidence-data";
export { collectEvidence, type Evidence } from "./evidence-data";
export { SourcePage } from "./SourcePage";
export { actualCalculation } from "./Calculation";
function EvidenceRows({ rows, open }: { rows: Evidence[]; open: (e: Evidence) => void }) {
  const [limit, setLimit] = useState(20);
  return (
    <>
      <div className="v1-evidence-entries">
        {rows.slice(0, limit).map((r, i) => {
          if (r.relation) {
            const { from, to, location } = r.relation;
            const show = (e: React.MouseEvent) => {
              e.stopPropagation();
              open(r);
            };
            return (
              <div
                className="ev-entry ev-edge v1-evidence-row-action v1-relation-row"
                key={i}
                onClick={() => open(r)}
              >
                <button
                  type="button"
                  title={from.path}
                  aria-label={r.title + " 참조 코드 비교 보기"}
                  onClick={show}
                >
                  <span className="v1-relation-endpoint">
                    <Icon name={from.kind} />
                    {from.title}
                  </span>
                  <small>
                    {from.path}
                    {location?.startLine
                      ? " · " + rangeLabel(location.startLine, location.endLine)
                      : ""}
                  </small>
                </button>
                <span className="arrow" aria-hidden="true">
                  →
                </span>
                <button
                  type="button"
                  title={to.path}
                  aria-label={r.title + " 대상 코드 비교 보기"}
                  onClick={show}
                >
                  <span className="v1-relation-endpoint">
                    <Icon name={to.kind} />
                    {to.title}
                  </span>
                  <small>
                    {to.path}
                    {to.declaration?.startLine ? " · " + rangeLabel(to.declaration.startLine) : ""}
                  </small>
                </button>
              </div>
            );
          }
          if (r.duplication)
            return (
              <button
                type="button"
                className="ev-entry ev-entry-action v1-evidence-row-action v1-duplicate-row"
                key={i}
                onClick={() => open(r)}
                aria-label={r.title + " 중복 코드 비교 보기"}
              >
                <span className="ev-entry-text">
                  <span className="ev-entry-title">{r.title}</span>
                  <span className="ev-entry-sub">
                    {r.duplication
                      .map((b) => b.path + " · " + rangeLabel(b.startLine, b.endLine))
                      .join(" / ")}
                  </span>
                </span>
                <span className="ev-entry-val">{r.duplication.length}개 위치</span>
                <span className="ev-jump">
                  <Icon name="right" />
                </span>
              </button>
            );
          const content = (
            <>
              <span className="ev-entry-text">
                <span className="ev-entry-title">{r.title}</span>
                <span className="ev-entry-sub">
                  {[
                    r.path,
                    rangeLabel(r.startLine, r.endLine) || (r.unitId ? "위치 미확인" : "파일 단위"),
                    r.description,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              {r.value && <span className="ev-entry-val">{r.value}</span>}
              {r.path && (
                <span className="ev-jump" aria-hidden="true">
                  <Icon name="right" />
                </span>
              )}
            </>
          );
          return r.path ? (
            <button
              type="button"
              className="ev-entry ev-entry-action v1-evidence-row-action"
              aria-label={(r.unitId ? r.path + " · " : "") + r.title + " 코드 근거 보기"}
              title="코드 근거 보기"
              key={i}
              onClick={() => open(r)}
            >
              {content}
            </button>
          ) : (
            <div className="ev-entry" key={i}>
              {content}
            </div>
          );
        })}
      </div>
      {rows.length > limit && (
        <button className="v1-more" onClick={() => setLimit((n) => n + 20)}>
          20개 더 보기 · {limit}/{rows.length}
        </button>
      )}
    </>
  );
}
export function EvidencePanel({
  snapshot,
  report,
  scope,
  m,
  keyName,
  provider,
  coverage,
  open,
  select,
}: {
  snapshot: Snapshot;
  report: Report;
  scope: Scope;
  m: Metric | undefined;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  open: (e: Evidence) => void;
  select: (s: Scope) => void;
}) {
  const rows = useMemo(
    () => collectEvidence(m, keyName, snapshot, scope, provider, coverage),
    [snapshot, scope, m, keyName, provider, coverage],
  );
  const variables = useMemo(
    () => buildVariables(m, keyName, snapshot, scope, provider, coverage, rows),
    [m, keyName, snapshot, scope, provider, coverage, rows],
  );
  const cycles = keyName === "cycles" ? cycleGroups(m, snapshot) : [];

  const sonarIssues = useMemo(
    () => (keyName === "cog" || keyName === "cogMax" ? cognitiveIssues(snapshot, scope) : []),
    [keyName, snapshot, scope],
  );
  const heading = useMemo(
    () => (keyName === "coverage" ? coverageSummary(rows) : rows.length + "개"),
    [keyName, rows],
  );
  return (
    <>
      <Section title={keyName === "cycles" ? "탐색에 사용된 데이터" : "계산에 사용된 입력값"}>
        {m?.status === "measured" ? (
          variables.length ? (
            <VariableOutline
              variables={variables}
              cycles={keyName === "cycles"}
              renderRows={(items) => <EvidenceRows rows={items} open={open} />}
            />
          ) : (
            <p className="v1-muted">
              도구가 직접 산출한 값입니다. 별도의 중간 계산 입력값을 반환하지 않습니다.
            </p>
          )
        ) : (
          <p className="v1-notice">{m?.reason || "측정 데이터 없음"}</p>
        )}

        {rows.length > 0 && (
          <div className="v1-evidence-list">
            <h4>
              근거 위치 <small>{heading}</small>
            </h4>
            <EvidenceRows rows={rows} open={open} />
          </div>
        )}
        {sonarIssues.length > 0 && (
          <div className="v1-reference">
            <h4>SonarQube 실제 이슈의 세부 증가분</h4>
            <p>
              검증 프로파일의 S3776 이슈가 반환된 함수에만 표시합니다. 이슈가 없는 함수에 증가분을
              추정하지 않습니다.
            </p>
            {sonarIssues.map((i, j) => (
              <div key={j}>
                <b>{i.message}</b>
                {i.flows
                  ?.flatMap((f) => f.locations || [])
                  .map((l, k) => {
                    const path = i.component.slice(i.component.lastIndexOf(":") + 1);
                    return (
                      <button
                        className="v1-flow-row"
                        key={k}
                        onClick={() =>
                          open({
                            title: scope.kind === "fn" ? scopeName(scope) : basename(path),
                            description: l.msg,
                            path,
                            startLine: l.textRange.startLine,
                            endLine: l.textRange.endLine,
                          })
                        }
                      >
                        <span>{rangeLabel(l.textRange.startLine, l.textRange.endLine)}</span>
                        <b>{l.msg}</b>
                        <Icon name="right" />
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section title={keyName === "cycles" ? "탐색 결과" : "수치 대입 및 계산 결과"}>
        {keyName === "cycles" ? (
          <CycleGraphs groups={cycles} m={m} scope={scope} snapshot={snapshot} />
        ) : (
          <div className="v1-result">
            {m?.status === "measured" ? (
              <Calculation m={m} k={keyName} />
            ) : (
              <span>{m?.reason || "미측정"}</span>
            )}
          </div>
        )}
        {m?.limitations.map((l) => (
          <p className="v1-muted" key={l}>
            {l}
          </p>
        ))}
      </Section>
    </>
  );
}
