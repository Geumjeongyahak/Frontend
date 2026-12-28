import { hydrate } from "./useDetailData";
import { useMemo, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  type HistoryReport as Report,
  type Scope,
  type MetricKey,
  type Provider,
  type CoverageKind,
  type DataStore,
  historyPointState,
  reportLabel,
} from "./model";
import { Icon } from "./ui";
import { day, shortDate, time } from "./historyDates";
import { HistoryFilters, type Popup, type Range } from "./HistoryFilters";
import { HistoryChart } from "./HistoryChart";
import { HistoryPreview } from "./HistoryPreview";
type Props = {
  onHydrated: () => void;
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

// Retain the applied range within a branch. Reset only the preview and menu when the displayed subject changes.
export function History(props: Props) {
  const [range, setRange] = useState<Range>({ limit: 20 });
  const identity = JSON.stringify([props.view.id, props.scope.id, props.keyName]);
  return <HistoryContent key={identity} {...props} range={range} setRange={setRange} />;
}
function HistoryContent({
  range,
  setRange,
  reports,
  onHydrated,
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
}: Props & { range: Range; setRange: (r: Range) => void }) {
  const [picked, setPicked] = useState(view.id);
  const [popup, setPopup] = useState<Popup>(null);
  const [menu, setMenu] = useState<{
    x: number;
    y: number;
    ids: string[];
    mode: "baseline" | "preview";
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<SVGGElement | null>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!t.closest(".history-popup")) setPopup(null);
      if (!t.closest(".history-context-menu")) setMenu(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (menu || popup)) {
        setPopup(null);
        setMenu(null);
        if (menu) anchorRef.current?.focus({ preventScroll: true });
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
  }, [menu, popup]);
  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!menu || !el) return;
    const box = el.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(menu.x + 4, window.innerWidth - box.width - 8)) + "px";
    el.style.top = Math.max(8, Math.min(menu.y + 4, window.innerHeight - box.height - 8)) + "px";
    el.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [menu]);

  const visible = range.dates
    ? reports.filter((r) => {
        const d = day(r.date);
        const { from, to } = range.dates!;
        return (!from || d >= from) && (!to || d <= to);
      })
    : reports.slice(-range.limit);
  const chosenBaseline = reports.find((r) => r.id === baseline);
  const chooseBaseline = (id: string | null) => {
    setBaseline(id);
    setPopup(null);
    setMenu(null);
  };
  const selected = visible.find((r) => r.id === picked) || visible.at(-1);
  const offset = visible.length ? reports.indexOf(visible[0]) : 0;
  const [attempt, setAttempt] = useState(0);
  const required = useMemo(() => {
    const list = range.dates
      ? reports.filter((r) => {
          const d = day(r.date),
            { from, to } = range.dates!;
          return (!from || d >= from) && (!to || d <= to);
        })
      : reports.slice(-range.limit);
    const start = reports.indexOf(list[0]);
    if (start > 0) list.unshift(reports[start - 1]);
    const ref = reports.find((r) => r.id === baseline);
    if (ref && !list.includes(ref)) list.push(ref);
    return list;
  }, [reports, range, baseline]);
  useEffect(() => {
    if (!required.some((r) => r.loadSummary)) return;
    let active = true;
    void hydrate(required).then(() => {
      if (active) onHydrated();
    });
    return () => {
      active = false;
    };
  }, [required, onHydrated, attempt]);
  const rows = visible.map((r, i) =>
    historyPointState(r, reports[offset + i - 1], view, scope, keyName, provider, coverage),
  );
  const fullYear =
    visible.length > 0 &&
    day(visible[0].date).slice(0, 4) !== day(visible.at(-1)!.date).slice(0, 4);
  const rangeDate = (date: string) => (fullYear ? day(date).replaceAll("-", "/") : shortDate(date));

  const selectedIdx = visible.findIndex((r) => r.id === selected?.id);
  const baseIdx = visible.findIndex((r) => r.id === baseline);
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
  const label = (r: Report) => reportLabel(r);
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
      {required.some((r) => r.summaryState === "failed") && (
        <button type="button" onClick={() => setAttempt((n) => n + 1)}>
          일부 이력 조회 실패 · 다시 시도
        </button>
      )}
      {selected && (
        <HistoryPreview
          reports={reports}
          view={view}
          scope={scope}
          keyName={keyName}
          provider={provider}
          coverage={coverage}
          selected={selected}
          baseline={baseline}
          openReport={openReport}
          visible={visible}
          selectedIdx={selectedIdx}
          select={select}
          rows={rows}
        />
      )}
      <div className="history-workspace">
        <HistoryFilters
          range={range}
          setRange={setRange}
          visible={visible}
          reports={reports}
          baseline={baseline}
          chooseBaseline={chooseBaseline}
          popup={popup}
          setPopup={setPopup}
          closeMenu={() => setMenu(null)}
        />
        {chosenBaseline && baseIdx === -1 && (
          <div className="history-outside">
            <Icon name="info" />
            <span>
              비교 기준 {reportLabel(chosenBaseline)} ({day(chosenBaseline.date)})은 현재 그래프
              조회 범위 밖에 있습니다. 비교에는 계속 적용됩니다.
            </span>
          </div>
        )}
        <HistoryChart
          rows={rows}
          view={view}
          scope={scope}
          keyName={keyName}
          provider={provider}
          coverage={coverage}
          selected={selected}
          selectedIdx={selectedIdx}
          baseline={baseline}
          fullYear={fullYear}
          select={select}
          openMenu={openMenu}
        />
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
