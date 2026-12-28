import { ReportMetadata } from "./ReportMetadata";
import { useEvaluation } from "./Evaluation";
import { useState } from "react";
import {
  type HistoryReport as Report,
  type Scope,
  type MetricKey,
  type Provider,
  type CoverageKind,
  type historyPointState,
  byHistory,
  metric,
  compare,
  dateLabel,
  displayValue,
  kindLabel,
  num,
  coverageLabel,
  reportLabel as label,
} from "./model";
import { Icon } from "./ui";
function ReportHeading({
  selected,
  selectedScope,
}: {
  selected: Report;
  selectedScope?: { paths?: string[]; kind: Scope["kind"] };
}) {
  return (
    <>
      <h4
        title={
          selected.originalTitle && selected.originalTitle !== selected.title
            ? "최초 수집 제목 · " + selected.originalTitle
            : undefined
        }
      >
        {selected.pr != null ? <span>#{selected.pr} </span> : null}
        {selected.title}
      </h4>
      <small>
        {selectedScope?.kind === "root" && selected.changes?.measured != null
          ? "PR 변경 " +
            (selected.changes.prTotal ?? selected.changes.total) +
            "개 · 측정 대상 변경 " +
            selected.changes.measured +
            "개 · 전체 측정 "
          : selected.changes
            ? "추가 " +
              selected.changes.added +
              " · 변경 " +
              selected.changes.modified +
              " · 삭제 " +
              selected.changes.deleted +
              " 파일 · "
            : ""}
        {selectedScope?.paths
          ? selectedScope.paths.length + "개 파일"
          : selectedScope
            ? kindLabel[selectedScope.kind]
            : "범위 없음"}
      </small>
    </>
  );
}
export function HistoryPreview({
  reports,
  view,
  scope,
  keyName,
  provider,
  coverage,
  selected,
  baseline,
  openReport,
  visible,
  selectedIdx,
  select,
  rows,
}: {
  reports: Report[];
  view: Report;
  scope: Scope;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  selected: Report;
  baseline: string | null;
  openReport: (r: Report) => void;
  visible: Report[];
  selectedIdx: number;
  select: (id: string) => void;
  rows: ReturnType<typeof historyPointState>[];
}) {
  const { defs, status, deltaTone } = useEvaluation(selected);
  const conf = defs[keyName];
  const reference = baseline
    ? reports.find((r) => r.id === baseline)
    : selected
      ? reports[reports.indexOf(selected) - 1]
      : undefined;
  const selectedScope = selected
    ? selected.id === view.id
      ? scope
      : byHistory(selected.snapshot, scope)
    : undefined;
  const result =
    selected && selectedScope
      ? compare(selected, selectedScope, keyName, reference, provider, coverage)
      : { delta: null, reason: "이 시점에는 해당 범위가 없습니다.", changed: false };
  const val = metric(selectedScope, keyName, provider, coverage);
  const pickNav = (dir: number) => {
    const i = selectedIdx + dir;
    if (i < 0 || i >= visible.length) return;
    select(visible[i].id);
  };
  const delta = result.delta;
  const comparisonCaption = reference
    ? (baseline ? "기준선 대비" : reference.pr != null ? "직전 PR 대비" : "직전 분석 대비") +
      (baseline && reference.pr != null ? " · #" + reference.pr : "")
    : "이전 분석 없음";
  const comparisonNote = reference
    ? [
        result.reason,
        baseline && selected && Date.parse(selected.date) < Date.parse(reference.date)
          ? "기준선 이전 시점"
          : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  // Retain the previous note while its disclosure collapses so the card cannot snap shut.
  const [lastNote, setLastNote] = useState("");
  if (comparisonNote && comparisonNote !== lastNote) setLastNote(comparisonNote);
  const noteText = comparisonNote || lastNote;
  const deltaClass = deltaTone(keyName, delta);
  return (
    <div className="v1-pr-card">
      <div className="v1-pr-header">
        <div className="v1-pr-nav">
          <button onClick={() => pickNav(-1)} disabled={selectedIdx <= 0} aria-label="이전 분석">
            <Icon name="left" />
          </button>
          <b>선택한 {label(selected)}</b>
          <button
            onClick={() => pickNav(1)}
            disabled={selectedIdx >= visible.length - 1}
            aria-label="다음 분석"
          >
            <Icon name="right" />
          </button>
          <span>
            {dateLabel(selected.date)} · {selected.commit?.slice(0, 7) || "커밋 미수집"}
          </span>
        </div>
        <div className="v1-pr-actions">
          {selected.id === view.id ? (
            <span className="v1-pr-current v1-muted">
              <Icon name="check" /> 현재 조회 중
            </span>
          ) : (
            <button className="v1-primary" onClick={() => openReport(selected)}>
              이 시점의 지표 보기 <Icon name="right" />
            </button>
          )}
        </div>
      </div>
      <div className="v1-pr-body">
        <div>
          <ReportHeading selected={selected} selectedScope={selectedScope} />
        </div>
        <div className="v1-pr-value">
          <div className="v1-pr-combined-label">
            {keyName === "coverage"
              ? "테스트 커버리지 (" + coverageLabel[coverage] + ")"
              : conf.label}{" "}
            · {comparisonCaption}
          </div>
          <div className="v1-pr-combined-readings">
            <strong className={status(val, keyName) + (val?.value == null ? " na" : "")}>
              {selectedScope
                ? displayValue(val, keyName)
                : selected
                  ? rows.find((r) => r.r.id === selected.id)?.state || "범위 없음"
                  : "범위 없음"}
            </strong>
            <div className={"v1-pr-delta-reading " + deltaClass}>
              <b>
                {delta === null
                  ? "—"
                  : delta === 0
                    ? "변화 없음"
                    : (delta > 0 ? "+" : "") +
                      num(delta, keyName) +
                      (conf.unit === "%" ? "%p" : conf.unit)}
              </b>
              {delta !== null && delta !== 0 && deltaClass !== "neutral" && (
                <span>{deltaClass === "good" ? "개선" : "악화"}</span>
              )}
            </div>
          </div>
        </div>
      </div>
      <ReportMetadata report={selected} />
      <div
        className={"v1-history-note-region" + (comparisonNote ? " has-note" : "")}
        aria-hidden={!comparisonNote}
      >
        <div>
          {noteText && (
            <div className="v1-history-note">
              <Icon name="info" />
              <span>{noteText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
