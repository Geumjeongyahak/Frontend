import { useState } from "react";
import { type HistoryReport as Report, reportLabel } from "./model";
import { Icon } from "./ui";
import { day, shortDate, time } from "./historyDates";
export type Range = { limit: number; dates?: { from: string; to: string } };
export type Popup = "period" | "baseline" | null;
export function HistoryFilters({
  range,
  setRange,
  visible,
  reports,
  baseline,
  chooseBaseline,
  popup,
  setPopup,
  closeMenu,
}: {
  range: Range;
  setRange: (range: Range) => void;
  visible: Report[];
  reports: Report[];
  baseline: string | null;
  chooseBaseline: (id: string | null) => void;
  popup: Popup;
  setPopup: (p: Popup) => void;
  closeMenu: () => void;
}) {
  const { limit, dates } = range;
  const period = !!dates;
  const { from, to } = dates ?? { from: "", to: "" };
  const [baselineSearch, setBaselineSearch] = useState(""),
    [baselineFrom, setBaselineFrom] = useState(""),
    [baselineTo, setBaselineTo] = useState(""),
    [baselineCount, setBaselineCount] = useState(10);
  const [draftFrom, setDraftFrom] = useState(""),
    [draftTo, setDraftTo] = useState(""),
    [periodError, setPeriodError] = useState(false);
  const baselineMatches =
    popup !== "baseline"
      ? []
      : [...reports].reverse().filter((r) => {
          const d = day(r.date),
            text = [
              reportLabel(r),
              r.title,
              r.originalTitle,
              r.milestone,
              ...(r.labels || []),
              ...(r.issues || []).map((i) => "issue-" + i),
              r.commit,
              d,
              d.replaceAll("-", "/"),
              shortDate(r.date),
              time(r.date),
            ]
              .join(" ")
              .toLowerCase();
          return (
            (!baselineFrom || d >= baselineFrom) &&
            (!baselineTo || d <= baselineTo) &&
            baselineSearch
              .trim()
              .toLowerCase()
              .split(/\s+/)
              .every((t) => (/^#\d+$/.test(t) ? r.pr === Number(t.slice(1)) : text.includes(t)))
          );
        });
  const chosenBaseline = reports.find((r) => r.id === baseline);
  const togglePopup = (id: "period" | "baseline") => {
    closeMenu();
    if (popup === id) {
      setPopup(null);
      return;
    }
    if (id === "period") {
      setDraftFrom(period ? from : visible[0] ? day(visible[0].date) : "");
      setDraftTo(period ? to : visible.at(-1) ? day(visible.at(-1)!.date) : "");
      setPeriodError(false);
    } else {
      setBaselineSearch("");
      setBaselineFrom("");
      setBaselineTo("");
      setBaselineCount(10);
    }
    setPopup(id);
  };
  const label = (r: Report) => reportLabel(r);
  return (
    <div className="history-toolbar">
      <div className="history-range-bar">
        <div className="history-range-left">
          <span>조회 범위</span>
          <div className="history-range-options" aria-label="최근 PR 조회">
            {[20, 50, 100].map((n) => (
              <button
                key={n}
                aria-pressed={!period && limit === n}
                onClick={() => {
                  setRange({ limit: n });
                  setPopup(null);
                }}
              >
                최근 {n}개
              </button>
            ))}
          </div>
          <details className="history-popup history-range-popup" open={popup === "period"}>
            <summary
              className={period ? "active" : ""}
              aria-label="그래프 조회 기간 선택"
              onClick={(e) => {
                e.preventDefault();
                togglePopup("period");
              }}
            >
              <Icon name="calendar" /> 기간 선택{" "}
              <span className="picker-chevron">
                <Icon name="down" />
              </span>
            </summary>
            <div className="history-popup-panel">
              <div className="history-period-fields">
                <label>
                  시작일
                  <input
                    type="date"
                    className="history-date-field"
                    value={draftFrom}
                    onChange={(e) => {
                      setDraftFrom(e.target.value);
                      setPeriodError(false);
                    }}
                  />
                </label>
                <label>
                  종료일
                  <input
                    type="date"
                    className="history-date-field"
                    value={draftTo}
                    onChange={(e) => {
                      setDraftTo(e.target.value);
                      setPeriodError(false);
                    }}
                  />
                </label>
              </div>
              {periodError && (
                <div className="history-period-error">종료일은 시작일 이후여야 합니다.</div>
              )}
              <div className="history-period-actions">
                <button
                  type="button"
                  onClick={() => {
                    setDraftFrom("");
                    setDraftTo("");
                    setRange({ limit });
                    setPopup(null);
                    setPeriodError(false);
                  }}
                >
                  초기화
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (draftFrom && draftTo && draftFrom > draftTo) {
                      setPeriodError(true);
                      return;
                    }
                    setRange({ limit, dates: { from: draftFrom, to: draftTo } });
                    setPopup(null);
                  }}
                >
                  적용
                </button>
              </div>
            </div>
          </details>
        </div>
      </div>
      <div className="comparison-control">
        <span>비교 기준</span>
        <details className="history-popup baseline-picker" open={popup === "baseline"}>
          <summary
            aria-label="비교 기준 선택"
            title="프로젝트 전체의 지표 비교에 적용"
            className={chosenBaseline ? "has-baseline" : ""}
            onClick={(e) => {
              e.preventDefault();
              togglePopup("baseline");
            }}
          >
            <span className="baseline-trigger-label">
              <Icon name={chosenBaseline ? "targetDiamond" : "compare"} />
              <span className="baseline-trigger-text">
                {chosenBaseline
                  ? label(chosenBaseline) + " · " + shortDate(chosenBaseline.date)
                  : reports.some((r) => r.pr != null)
                    ? "직전 PR"
                    : "직전 분석"}
              </span>
            </span>
            <span className="picker-chevron">
              <Icon name="down" />
            </span>
          </summary>
          <div className="history-popup-panel">
            <label className="baseline-search-wrap">
              <Icon name="search" />
              <input
                type="search"
                aria-label="기준선 PR 검색"
                placeholder="PR 번호, 제목, 커밋, 날짜 검색"
                value={baselineSearch}
                onChange={(e) => {
                  setBaselineSearch(e.target.value);
                  setBaselineCount(10);
                }}
              />
            </label>
            <div className="baseline-date-filter">
              <input
                type="date"
                className="history-date-field"
                aria-label="기준선 검색 시작일"
                value={baselineFrom}
                onChange={(e) => {
                  setBaselineFrom(e.target.value);
                  setBaselineCount(10);
                }}
              />
              <span>~</span>
              <input
                type="date"
                className="history-date-field"
                aria-label="기준선 검색 종료일"
                value={baselineTo}
                onChange={(e) => {
                  setBaselineTo(e.target.value);
                  setBaselineCount(10);
                }}
              />
            </div>
            <button
              className="baseline-option"
              aria-pressed={!baseline}
              onClick={() => chooseBaseline(null)}
            >
              <span>
                <strong>직전 {reports.some((r) => r.pr != null) ? "PR" : "분석"}과 비교</strong>
                <small>별도의 기준선을 지정하지 않습니다.</small>
              </span>
              {!baseline && <Icon name="check" />}
            </button>
            {reports
              .filter((r) => r.official)
              .map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="baseline-option"
                  aria-pressed={baseline === r.id}
                  onClick={() => chooseBaseline(r.id)}
                >
                  <span>
                    <strong>최초 공식 기준선 · {reportLabel(r)}</strong>
                    <small>
                      {r.commit?.slice(0, 7)} · {shortDate(r.date)}
                    </small>
                  </span>
                </button>
              ))}
            <div className="baseline-result-head">
              <span>{baselineSearch || baselineFrom || baselineTo ? "검색 결과" : "최근 PR"}</span>
              <span>{baselineMatches.length}개</span>
            </div>
            <div className="baseline-results">
              <div className="baseline-result-list">
                {baselineMatches.slice(0, baselineCount).map((r) => (
                  <button
                    key={r.id}
                    className="baseline-option"
                    aria-pressed={baseline === r.id}
                    onClick={() => chooseBaseline(r.id)}
                  >
                    <span>
                      <strong>{label(r)}</strong>
                      <small className="baseline-meta">
                        {shortDate(r.date)} {time(r.date)}
                      </small>
                      <small>
                        {r.title} · {r.commit?.slice(0, 7)}
                      </small>
                    </span>
                    {baseline === r.id && <Icon name="check" />}
                  </button>
                ))}
                {!baselineMatches.length && (
                  <div className="baseline-empty">검색 결과가 없습니다.</div>
                )}
              </div>
              {baselineMatches.length > baselineCount && (
                <button className="baseline-more" onClick={() => setBaselineCount((n) => n + 10)}>
                  이전 PR 더 보기
                </button>
              )}
            </div>
          </div>
        </details>
        {baseline && (
          <button className="v1-danger-link" onClick={() => chooseBaseline(null)}>
            해제
          </button>
        )}
      </div>
    </div>
  );
}
