import { definitionFor, useEvaluation } from "./Evaluation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  type HistoryReport as Report,
  type MetricKey,
  type Scope,
  type Provider,
  type CoverageKind,
  type historyPointState,
  defs,
  compare,
  num,
  status,
  target,
  reportLabel as label,
} from "./model";
import { day, time } from "./historyDates";
const axisStep = (n: number) => {
  const m = 10 ** Math.floor(Math.log10(n || 1)),
    f = n / m;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * m;
};

type ChartProps = {
  rows: ReturnType<typeof historyPointState>[];
  view: Report;
  scope: Scope;
  keyName: MetricKey;
  provider: Provider;
  coverage: CoverageKind;
  selected?: Report;
  selectedIdx: number;
  baseline: string | null;
  fullYear: boolean;
  select: (id: string) => void;
  openMenu: (
    event: React.MouseEvent<SVGGElement> | React.KeyboardEvent<SVGGElement>,
    ids: string[],
    mode: "preview" | "baseline",
  ) => void;
};
export function HistoryChart({
  rows,
  view,
  scope,
  keyName,
  provider,
  coverage,
  selected,
  selectedIdx,
  baseline,
  fullYear,
  select,
  openMenu,
}: ChartProps) {
  const visible = rows.map((r) => r.r);
  const { current } = useEvaluation();
  const rules = rows.map(({ r }) => definitionFor(r.snapshot.analysis, keyName, current));
  const conf = rules[selectedIdx] ?? rules[0] ?? defs[keyName];
  const goals = rules.flatMap((rule) => (rule.target === undefined ? [] : [rule.target]));
  const mixed = rules.some(
    (rule) => rule.target !== conf.target || rule.direction !== conf.direction,
  );
  const hasPoints = visible.length > 0;
  const traceId = useId().replaceAll(":", "");
  const chartRef = useRef<HTMLDivElement>(null),
    traceRef = useRef<SVGRectElement>(null);
  const [chartWidth, setChartWidth] = useState(1040),
    [chartVisible, setChartVisible] = useState(false);
  useLayoutEffect(() => {
    const el = chartRef.current;
    if (!el) return;
    const resize = new ResizeObserver(([e]) => setChartWidth(Math.round(e.contentRect.width)));
    resize.observe(el);
    const observer = new IntersectionObserver(
      ([e]) => {
        setChartVisible(e.isIntersecting && e.intersectionRatio > 0);
      },
      { threshold: [0, 0.001] },
    );
    observer.observe(el);
    return () => {
      resize.disconnect();
      observer.disconnect();
    };
  }, [hasPoints]);
  const values = rows.map((r) => r.m?.value).filter((n): n is number => n != null);
  const limits = [0, ...values, ...goals],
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      rect.setAttribute("width", String(width));
      return;
    }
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
  const dateGroups: { date: string; start: number; end: number }[] = [];
  rows.forEach((v, i) => {
    const date = day(v.r.date);
    if (dateGroups.at(-1)?.date === date) dateGroups.at(-1)!.end = i;
    else dateGroups.push({ date, start: i, end: i });
  });
  return (
    <>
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
        {goals.length > 0 && (
          <span>
            <i className="v1-line goal" />
            {mixed ? "시점별 목표" : "권장 목표"}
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
                <text key={i} x={52} y={y(value) + 4} textAnchor="end" fill="#9daab7" fontSize="12">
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
              role="group"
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
              {mixed
                ? rules.map((rule, i) =>
                    rule.target === undefined ? null : (
                      <line
                        key={rows[i].r.id}
                        x1={x(i) - spacing / 2}
                        x2={x(i) + spacing / 2}
                        y1={y(rule.target)}
                        y2={y(rule.target)}
                        stroke="#6caaa0"
                        strokeDasharray="7 5"
                      />
                    ),
                  )
                : conf.target !== undefined && (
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
              <g clipPath={"url(#" + traceId + ")"} className="v1-graph-lines" pointerEvents="none">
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
                  st = status(r.m, keyName, rules[i]),
                  goal = rules[i].unknown ? "당시 기준 미확인" : target(keyName, rules[i]),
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
                      label(r.r) +
                      " " +
                      r.state +
                      (r.lifecycle === "생성" ? " · 생성" : "") +
                      " · " +
                      goal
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
                    >
                      <title>{r.r.title + " · " + goal}</title>
                    </rect>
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
                  click = (e: React.MouseEvent<SVGGElement> | React.KeyboardEvent<SVGGElement>) => {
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
                목표 {target(keyName, conf)}
              </text>
            </svg>
          )}
        </div>
      ) : (
        <div className="v1-empty">선택 기간에 분석 결과가 없습니다.</div>
      )}
    </>
  );
}
