import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import {
  HistoryReport as Report,
  Scope,
  MetricKey,
  Provider,
  CoverageKind,
  defs,
  metric,
  byHistory,
  displayValue,
  num,
  status,
  compare,
  reportLabel,
  dateLabel,
  target,
  kindLabel,
  coverageLabel,
  DataStore,
  deltaTone,
  historyPointState,
} from "./model";
import { Icon } from "./ui";
type Props = {
  reports: Report[];
  view: Report;
  scope: Scope;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  baseline: string | null;
  setBaseline: (id: string | null) => void;
  openReport: (r: Report) => void;
  branch: string;
  branches: DataStore["branches"];
  switchBranch: (name: string) => void;
};
const day = (d: string) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(d));
const shortDate = (d: string) => day(d).slice(5).replace("-", "/");
const time = (d: string) =>
  new Date(d).toLocaleTimeString("ko-KR", {
    timeZone: "Asia/Seoul",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
const axisStep = (n: number) => {
  const m = 10 ** Math.floor(Math.log10(n || 1)),
    f = n / m;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * m;
};
export function History({
  reports,
  view,
  scope,
  keyName,
  provider,
  coverage,
  baseline,
  setBaseline,
  openReport,
  branch,
  branches,
  switchBranch,
}: Props) {
  const [baselineSearch, setBaselineSearch] = useState(""),
    [baselineFrom, setBaselineFrom] = useState(""),
    [baselineTo, setBaselineTo] = useState(""),
    [baselineCount, setBaselineCount] = useState(10);
  const [picked, setPicked] = useState(view.id),
    [limit, setLimit] = useState(20),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const [period, setPeriod] = useState(false),
    [draftFrom, setDraftFrom] = useState(""),
    [draftTo, setDraftTo] = useState(""),
    [periodError, setPeriodError] = useState(false);
  const [popup, setPopup] = useState<"period" | "baseline" | null>(null),
    [menu, setMenu] = useState<{
      x: number;
      y: number;
      ids: string[];
      mode: "baseline" | "preview";
    } | null>(null);
  const traceId = useId().replaceAll(":", "");
  const menuRef = useRef<HTMLDivElement>(null),
    chartRef = useRef<HTMLDivElement>(null),
    traceRef = useRef<SVGRectElement>(null);
  const [chartWidth, setChartWidth] = useState(1040),
    [chartVisible, setChartVisible] = useState(false);
  const anchorRef = useRef<SVGGElement | null>(null);
  useEffect(() => {
    setPicked(view.id);
    setMenu(null);
    setPopup(null);
  }, [view.id, scope.id, keyName]);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!t.closest(".history-popup")) setPopup(null);
      if (!t.closest(".history-context-menu")) setMenu(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPopup(null);
        setMenu(null);
        anchorRef.current?.focus({ preventScroll: true });
        anchorRef.current = null;
      }
    };
    const scroll = (e: Event) => {
      if (
        !(e.target instanceof Element) ||
        !e.target.closest(".history-context-menu,.history-popup-panel")
      )
        setMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    window.addEventListener("scroll", scroll, true);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
      window.removeEventListener("scroll", scroll, true);
    };
  }, []);
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!menu || !el) return;
    const box = el.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(menu.x + 4, window.innerWidth - box.width - 8)) + "px";
    el.style.top = Math.max(8, Math.min(menu.y + 4, window.innerHeight - box.height - 8)) + "px";
    el.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [menu]);
  const filtered = reports.filter(
    (r) => !period || ((!from || day(r.date) >= from) && (!to || day(r.date) <= to)),
  );
  const visible = period ? filtered : filtered.slice(-limit);
  useLayoutEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const resize = new ResizeObserver(([e]) => setChartWidth(Math.round(e.contentRect.width)));
    resize.observe(el);
    const observer = new IntersectionObserver(
      ([e]) => {
        setChartVisible(e.isIntersecting && e.intersectionRatio >= 0.65);
      },
      { threshold: [0, 0.65] },
    );
    observer.observe(el);
    return () => {
      resize.disconnect();
      observer.disconnect();
    };
  }, [visible.length > 0]);
  const baselineMatches = [...reports].reverse().filter((r) => {
    const d = day(r.date),
      text = [
        reportLabel(r),
        r.title,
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
  const chooseBaseline = (id: string | null) => {
    setBaseline(id);
    setPopup(null);
    setMenu(null);
  };
  const togglePopup = (id: "period" | "baseline") => {
    setMenu(null);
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
  const selected = visible.find((r) => r.id === picked) || visible.at(-1);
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
  const rows = visible.map((r) =>
    historyPointState(r, reports[reports.indexOf(r) - 1], view, scope, keyName, provider, coverage),
  );
  const fullYear =
    visible.length > 0 &&
    day(visible[0].date).slice(0, 4) !== day(visible.at(-1)!.date).slice(0, 4);
  const rangeDate = (date: string) => (fullYear ? day(date).replaceAll("-", "/") : shortDate(date));
  const conf = defs[keyName],
    selectedIdx = visible.findIndex((r) => r.id === selected?.id);
  const values = rows.map((r) => r.m?.value).filter((n): n is number => n != null);
  const limits = [0, ...values, ...(conf.target === undefined ? [] : [conf.target])],
    min = Math.min(...limits),
    max = Math.max(...limits),
    whole = limits.every(Number.isInteger) && conf.unit !== "%";
  const step = Math.max(whole ? 1 : 0, axisStep((max - min || 1) / 4)),
    minY = Math.floor(min / step) * step,
    maxY = Math.max(minY + step * (whole ? 1 : 4), Math.ceil(max / step) * step),
    span = maxY - minY,
    ticks = Math.round(span / step);
  const spacing = 100,
    left = 82,
    right = 82,
    top = 50,
    bottom = 72,
    height = 288,
    plotH = height - top - bottom;
  const width = Math.max(chartWidth, left + right + spacing * Math.max(0, rows.length - 1));
  const startX = Math.max(left, (width - spacing * Math.max(0, rows.length - 1)) / 2);
  const visibleKey = visible.map((r) => r.id).join("|");
  // Each PR has a fixed horizontal interval. Keep the chosen point in view, without snapping on ordinary scrollbar movement.
  useLayoutEffect(() => {
    const el = chartRef.current;
    if (!el || selectedIdx < 0) return;
    const xx = startX + selectedIdx * spacing;
    const minScroll = Math.max(0, xx - el.clientWidth + right),
      maxScroll = Math.max(0, xx - left);
    if (el.scrollLeft < minScroll || el.scrollLeft > maxScroll)
      el.scrollLeft = Math.min(Math.max(el.scrollLeft, minScroll), maxScroll);
  }, [visibleKey, selectedIdx, width, startX]);
  const traceKey = [
    scope.id,
    keyName,
    provider,
    coverage,
    view.id,
    ...visible.map((r) => r.id),
  ].join("|");
  useLayoutEffect(() => {
    const rect = traceRef.current;
    if (!rect) return;
    rect.setAttribute("x", "0");
    rect.setAttribute("width", "0");
    if (!chartVisible) return;
    let frame = 0,
      start: number | null = null;
    const el = chartRef.current,
      offset = el?.scrollLeft || 0,
      viewport = el?.clientWidth || width;
    const draw = (now: number) => {
      if (start === null) start = now;
      // Manual horizontal navigation takes precedence over the introductory reveal.
      const moved = Math.abs((el?.scrollLeft || 0) - offset) > 0.5;
      const t = moved ? 1 : Math.min(1, (now - start) / 1150);
      rect.setAttribute("x", String(t === 1 ? 0 : offset));
      rect.setAttribute(
        "width",
        String(
          t === 1 ? width : viewport * (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
        ),
      );
      if (t < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [chartVisible, traceKey, width]);
  const tagWidth = 144,
    hitWidth = spacing - 12,
    dotRadius = 5;
  const x = (i: number) => startX + i * spacing,
    y = (n: number) => top + ((maxY - n) / span) * plotH;
  const baseIdx = rows.findIndex((r) => r.r.id === baseline),
    baseValue = rows[baseIdx]?.m?.value;
  const select = (id: string) => {
    setPicked(id);
    setPopup(null);
    setMenu(null);
  };
  const openMenu = (
    event: React.MouseEvent<SVGGElement> | React.KeyboardEvent<SVGGElement>,
    ids: string[],
    mode: "baseline" | "preview",
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setPopup(null);
    anchorRef.current = event.currentTarget;
    const rect = event.currentTarget.getBoundingClientRect(),
      mx = "clientX" in event && event.clientX ? event.clientX : rect.left + rect.width / 2,
      my = "clientY" in event && event.clientY ? event.clientY : rect.bottom;
    setMenu({ x: mx, y: my, ids, mode });
  };
  const dateGroups: { date: string; start: number; end: number }[] = [];
  rows.forEach((v, i) => {
    const date = day(v.r.date);
    if (dateGroups.at(-1)?.date === date) dateGroups.at(-1)!.end = i;
    else dateGroups.push({ date, start: i, end: i });
  });
  const pickNav = (dir: number) => {
    const i = selectedIdx + dir;
    if (i < 0 || i >= visible.length) return;
    select(visible[i].id);
  };
  const label = (r: Report) => reportLabel(r);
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
  useLayoutEffect(() => {
    if (comparisonNote) setLastNote(comparisonNote);
  }, [comparisonNote]);
  const noteText = comparisonNote || lastNote;
  const deltaClass = deltaTone(keyName, delta);
  return (
    <section className="v1-section v1-history">
      <div className="v1-heading-row">
        <div className="history-branch-heading">
          <h3>품질 변화 이력</h3>
          {branches.length > 1 && (
            <label className="branch-select-wrap history-branch-select">
              <span className="branch-select-icon">
                <Icon name="branch" />
              </span>
              <select
                aria-label="이력 브랜치 선택"
                value={branch}
                onChange={(e) => switchBranch(e.target.value)}
              >
                {branches.map((b) => (
                  <option key={b.name} value={b.name}>
                    {b.name}
                    {b.demo ? " · 목데이터" : ""}
                    {b.status === "merged"
                      ? " · 병합 완료"
                      : b.status === "deleted"
                        ? " · 삭제됨"
                        : ""}
                  </option>
                ))}
              </select>
              <span className="branch-select-caret" />
            </label>
          )}
        </div>
        <span className="v1-muted">
          {visible.length && visible[0]
            ? rangeDate(visible[0].date) +
              (day(visible[0].date) === day(visible.at(-1)!.date)
                ? ""
                : " – " + rangeDate(visible.at(-1)!.date)) +
              " · "
            : ""}
          {visible.length}개 / 전체 {reports.length}개 분석
          {reports.every((r) => r.snapshot.analysis.demo)
            ? " · 목데이터"
            : reports.every((r) => r.snapshot.analysis.mode === "verification")
              ? " · 검증 전용"
              : ""}
        </span>
      </div>
      {selected && (
        <div className="v1-pr-card">
          <div className="v1-pr-header">
            <div className="v1-pr-nav">
              <button
                onClick={() => pickNav(-1)}
                disabled={selectedIdx <= 0}
                aria-label="이전 분석"
              >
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
              <h4>
                {selected.pr != null ? <span>#{selected.pr} </span> : null}
                {selected.title}
              </h4>
              <small>
                {selected.changes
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
      )}
      <div className="history-workspace">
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
                      setLimit(n);
                      setPeriod(false);
                      setFrom("");
                      setTo("");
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
                        setFrom("");
                        setTo("");
                        setPeriod(false);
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
                        setFrom(draftFrom);
                        setTo(draftTo);
                        setPeriod(true);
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
                <div className="baseline-result-head">
                  <span>
                    {baselineSearch || baselineFrom || baselineTo ? "검색 결과" : "최근 PR"}
                  </span>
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
                    <button
                      className="baseline-more"
                      onClick={() => setBaselineCount((n) => n + 10)}
                    >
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
        {chosenBaseline && baseIdx === -1 && (
          <div className="history-outside">
            <Icon name="info" />
            <span>
              비교 기준 {reportLabel(chosenBaseline)} ({day(chosenBaseline.date)})은 현재 그래프
              조회 범위 밖에 있습니다. 비교에는 계속 적용됩니다.
            </span>
          </div>
        )}
        <div className="v1-plot-header">
          <span>
            <i className="v1-line" />
            측정값
          </span>
          {rows.some(
            (r, i) =>
              i > 0 &&
              r.sc &&
              rows[i - 1].sc &&
              JSON.stringify([...(r.sc.paths || [])].sort()) !==
                JSON.stringify([...(rows[i - 1].sc?.paths || [])].sort()),
          ) && (
            <span>
              <i className="v1-line dashed" />
              파일 구성 변경
            </span>
          )}
          {conf.target !== undefined && (
            <span>
              <i className="v1-line goal" />
              권장 목표
            </span>
          )}
          {rows.some((r) => r.m?.value == null) && (
            <span className="history-legend-absent">— 범위 없음 / 미측정 / 해당 없음</span>
          )}
          {rows.some((r) => r.lifecycle) && (
            <span className="history-legend-absent">생성 · 삭제</span>
          )}
          <span className="v1-blue">◇ 기준선</span>
          <span className="v1-purple">○ 선택 {view.pr == null ? "분석" : "PR"}</span>
          <span className="v1-plot-hint">클릭: 시점 선택 · 우클릭: 기준선 설정</span>
        </div>
        {rows.length ? (
          <div className="v1-chart-frame">
            <svg className="v1-chart-axis" width="62" height={height} aria-hidden="true">
              {Array.from({ length: ticks + 1 }, (_, i) => {
                const value = minY + step * i;
                return (
                  <text
                    key={i}
                    x={52}
                    y={y(value) + 4}
                    textAnchor="end"
                    fill="#9daab7"
                    fontSize="12"
                  >
                    {num(value, keyName)}
                    {conf.unit}
                  </text>
                );
              })}
            </svg>
            <div
              className="v1-chart-scroll"
              ref={chartRef}
              tabIndex={0}
              aria-label="PR 품질 변화 이력 가로 스크롤"
            >
              <svg
                className="v1-chart"
                viewBox={"0 0 " + width + " " + height}
                style={{ width: width, height: height, minWidth: width }}
                role="img"
                aria-label="품질 변화 그래프"
              >
                {Array.from({ length: ticks + 1 }, (_, i) => i).map((i) => {
                  const value = minY + step * i;
                  return (
                    <g key={i}>
                      <line
                        x1={0}
                        y1={y(value)}
                        x2={width}
                        y2={y(value)}
                        stroke="#364048"
                        strokeDasharray="3 5"
                      />
                    </g>
                  );
                })}
                {conf.target !== undefined && (
                  <g>
                    <line
                      x1={0}
                      y1={y(conf.target)}
                      x2={width}
                      y2={y(conf.target)}
                      stroke="#6caaa0"
                      strokeDasharray="7 5"
                    />
                  </g>
                )}
                <defs>
                  <clipPath id={traceId} clipPathUnits="userSpaceOnUse">
                    <rect
                      ref={traceRef}
                      key={traceKey}
                      x={0}
                      y={0}
                      width={0}
                      height={height}
                      className={"v1-graph-trace" + (chartVisible ? " is-visible" : "")}
                    />
                  </clipPath>
                </defs>
                <g
                  clipPath={"url(#" + traceId + ")"}
                  className="v1-graph-lines"
                  pointerEvents="none"
                >
                  {rows.map((r, i) => {
                    const prev = rows[i - 1];
                    if (!prev || prev.m?.value == null || r.m?.value == null) return null;
                    if (
                      !r.sc ||
                      compare(r.r, r.sc, keyName, prev.r, provider, coverage).delta === null
                    )
                      return null;
                    const same =
                      JSON.stringify([...(prev.sc?.paths || [])].sort()) ===
                      JSON.stringify([...(r.sc?.paths || [])].sort());
                    return (
                      <line
                        key={"line-" + i}
                        x1={x(i - 1)}
                        y1={y(prev.m.value)}
                        x2={x(i)}
                        y2={y(r.m.value)}
                        stroke="#acc9e4"
                        strokeWidth="2.6"
                        strokeDasharray={same ? undefined : "7 5"}
                      />
                    );
                  })}
                </g>
                {rows.map((r, i) => {
                  const xx = x(i),
                    yy = r.m?.value == null ? height - bottom : y(r.m.value),
                    isSelected = r.r.id === selected?.id,
                    isBase = r.r.id === baseline,
                    nearBaseline =
                      isSelected &&
                      !isBase &&
                      baseIdx >= 0 &&
                      baseValue != null &&
                      Math.abs(xx - x(baseIdx)) < tagWidth + 12 &&
                      Math.abs(yy - y(baseValue)) < 28,
                    tagCenter = Math.max(tagWidth / 2 + 3, Math.min(xx, width - tagWidth / 2 - 3)),
                    tagTop = nearBaseline
                      ? yy + 43 <= height - bottom
                        ? yy + 17
                        : Math.max(4, yy - 76)
                      : Math.max(4, yy - 48),
                    st = status(r.m, keyName),
                    color =
                      st === "bad"
                        ? "#ef8585"
                        : st === "warn"
                          ? "#e7b75f"
                          : st === "good"
                            ? "#61c697"
                            : "#9dbfe2";
                  return (
                    <g
                      key={r.r.id}
                      tabIndex={0}
                      role="button"
                      aria-label={
                        label(r.r) + " " + r.state + (r.lifecycle === "생성" ? " · 생성" : "")
                      }
                      aria-pressed={isSelected}
                      aria-haspopup="menu"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          select(r.r.id);
                        } else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))
                          openMenu(e, [r.r.id], "baseline");
                      }}
                      onClick={() => select(r.r.id)}
                      onContextMenu={(e) => openMenu(e, [r.r.id], "baseline")}
                      className="v1-plot-point"
                    >
                      <rect
                        x={xx - hitWidth / 2}
                        y={top - 35}
                        width={hitWidth}
                        height={height - top + 26}
                        fill="transparent"
                      />
                      {r.m?.value == null ? (
                        <text x={xx} y={yy - 4} fill="#8593a3" textAnchor="middle" fontSize="11">
                          {r.state}
                        </text>
                      ) : (
                        <circle
                          cx={xx}
                          cy={yy}
                          r={dotRadius}
                          fill={color}
                          stroke="#171a1d"
                          strokeWidth="2"
                        />
                      )}
                      {isBase && (
                        <path
                          d={"M" + xx + " " + (yy - 13) + "l13 13 -13 13 -13 -13Z"}
                          stroke="#8bbfec"
                          strokeWidth="2"
                          fill="none"
                        />
                      )}
                      {isSelected && (
                        <circle
                          cx={xx}
                          cy={yy}
                          r={isBase ? 8 : 10}
                          fill="none"
                          stroke="#be9de4"
                          strokeWidth="2"
                        />
                      )}
                      {isBase || isSelected ? (
                        <g>
                          <rect
                            x={tagCenter - tagWidth / 2}
                            y={tagTop}
                            width={tagWidth}
                            height="24"
                            rx="5"
                            fill={isSelected ? "#3b304a" : "#243b4e"}
                            stroke={isSelected ? "#8d6fb6" : "#689fc7"}
                          />
                          <text
                            x={tagCenter}
                            y={tagTop + 16}
                            textAnchor="middle"
                            fill={isSelected ? "#e0ccf9" : "#c6e1fa"}
                            fontSize="12"
                            fontWeight="600"
                          >
                            {isBase && isSelected
                              ? "기준선 · 선택"
                              : isBase
                                ? "기준선"
                                : r.r.pr != null
                                  ? "선택한 PR"
                                  : "선택한 분석"}{" "}
                            {r.state}
                          </text>
                        </g>
                      ) : (
                        r.m?.value != null && (
                          <text x={xx} y={yy - 12} fill="#b5c8d9" textAnchor="middle" fontSize="12">
                            {num(r.m.value, keyName)}
                            {r.lifecycle === "생성" ? " · 생성" : ""}
                          </text>
                        )
                      )}
                      {
                        <>
                          <text
                            x={xx}
                            y={height - bottom + 49}
                            fill={isSelected ? "#d7bdf6" : isBase ? "#a6cdea" : "#a4b1bd"}
                            fontSize="12"
                            textAnchor="middle"
                          >
                            {r.r.pr != null ? "#" + r.r.pr : "최초 분석"}
                          </text>
                          <text
                            x={xx}
                            y={height - bottom + 65}
                            fill="#81909e"
                            fontSize="10"
                            textAnchor="middle"
                          >
                            {time(r.r.date)}
                          </text>
                        </>
                      }
                    </g>
                  );
                })}
                {dateGroups.map((d) => {
                  const ids = rows.slice(d.start, d.end + 1).map((r) => r.r.id),
                    mid = (x(d.start) + x(d.end)) / 2,
                    click = (
                      e: React.MouseEvent<SVGGElement> | React.KeyboardEvent<SVGGElement>,
                    ) => {
                      if (ids.length === 1) select(ids[0]);
                      else openMenu(e, ids, "preview");
                    };
                  return (
                    <g
                      key={d.date}
                      tabIndex={0}
                      role="button"
                      aria-haspopup="menu"
                      aria-label={d.date + " · " + ids.length + "개 PR"}
                      className={"history-date-group" + (ids.length > 1 ? " multiple" : "")}
                      onClick={click}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          click(e);
                        } else if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10"))
                          openMenu(e, ids, "baseline");
                      }}
                      onContextMenu={(e) => openMenu(e, ids, "baseline")}
                    >
                      <rect
                        x={mid - Math.min(36, Math.max(19, spacing * 0.48))}
                        y={height - bottom + 12}
                        width={2 * Math.min(36, Math.max(19, spacing * 0.48))}
                        height={25}
                        rx="3"
                        className="history-date-hit"
                      />
                      {ids.length > 1 && (
                        <path
                          d={
                            "M" +
                            (x(d.start) - 13) +
                            " " +
                            (height - bottom + 17) +
                            "v-5H" +
                            (x(d.end) + 13) +
                            "v5"
                          }
                          className="history-date-bracket"
                        />
                      )}
                      <text
                        x={mid}
                        y={height - bottom + 31}
                        textAnchor="middle"
                        className="history-date"
                      >
                        {fullYear ? d.date.replaceAll("-", "/") : d.date.slice(5).replace("-", "/")}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            {conf.target !== undefined && (
              <svg className="v1-chart-target" width="104" height={height} aria-hidden="true">
                <text
                  className="v1-goal-label"
                  x={10}
                  y={y(conf.target) + 4}
                  fill="#9ecfc3"
                  fontSize="12"
                >
                  목표 {target(keyName)}
                </text>
              </svg>
            )}
          </div>
        ) : (
          <div className="v1-empty">선택 기간에 분석 결과가 없습니다.</div>
        )}
      </div>
      {menu && (
        <div
          ref={menuRef}
          className="history-context-menu"
          style={{ left: menu.x, top: menu.y }}
          role="menu"
          aria-label="PR 작업"
        >
          {(() => {
            const items = menu.ids
              .map((id) => reports.find((r) => r.id === id))
              .filter((r): r is Report => !!r);
            if (!items.length) return null;
            const first = items[0];
            return (
              <>
                <div className="history-context-heading">
                  <strong>
                    {items.length === 1
                      ? label(first)
                      : day(first.date) + " · " + items.length + "개 PR"}
                  </strong>
                  <small>
                    {items.length === 1
                      ? day(first.date) + " " + time(first.date)
                      : menu.mode === "preview"
                        ? "그래프에서 선택할 PR"
                        : "기준선으로 설정할 PR 선택"}
                  </small>
                </div>
                {items.length === 1 && menu.mode === "baseline" ? (
                  <>
                    <button
                      role="menuitem"
                      className={
                        "history-context-action" + (baseline === first.id ? " context-clear" : "")
                      }
                      onClick={() => chooseBaseline(baseline === first.id ? null : first.id)}
                    >
                      <Icon name={baseline === first.id ? "contextX" : "targetDiamond"} />
                      {baseline === first.id ? "기준선 해제" : "기준선으로 설정"}
                    </button>
                    {view.id !== first.id && (
                      <button
                        role="menuitem"
                        className="history-context-action context-view"
                        onClick={() => {
                          setMenu(null);
                          openReport(first);
                        }}
                      >
                        <Icon name="right" />이 시점의 지표 보기
                      </button>
                    )}
                  </>
                ) : (
                  items.map((r) => (
                    <button
                      role="menuitem"
                      key={r.id}
                      className={
                        "history-context-action history-context-pr-row" +
                        (menu.mode === "baseline" && baseline === r.id ? " context-clear" : "")
                      }
                      onClick={() =>
                        menu.mode === "preview"
                          ? select(r.id)
                          : chooseBaseline(baseline === r.id ? null : r.id)
                      }
                    >
                      <Icon
                        name={
                          menu.mode === "preview"
                            ? "pointer"
                            : baseline === r.id
                              ? "contextX"
                              : "targetDiamond"
                        }
                      />
                      <span className="history-context-pr-meta">
                        <strong>
                          {label(r)} · {time(r.date)}
                        </strong>
                        <small>{r.title}</small>
                      </span>
                      {menu.mode === "preview" ? (
                        selected?.id === r.id ? (
                          <Icon name="check" />
                        ) : null
                      ) : (
                        <span className="history-context-pr-operation">
                          {baseline === r.id ? "해제" : "기준선 설정"}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </>
            );
          })()}
        </div>
      )}
    </section>
  );
}
