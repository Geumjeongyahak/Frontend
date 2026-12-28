import { useId } from "react";
import { scopePath, type Metric, type Scope, type Snapshot } from "./model";

type Edge = { from: string; to: string };
type Group = { files: string[]; edges: Edge[] };
type Point = { x: number; y: number };
const filename = (path: string) => path.split("/").at(-1) || path;

const groupCache = new WeakMap<Metric, { snapshot: Snapshot; groups: Group[] }>();
export function cycleGroups(m: Metric | undefined, snapshot: Snapshot): Group[] {
  if (m?.status !== "measured" || !Array.isArray(m.inputs.groups)) return [];
  const cached = groupCache.get(m);
  if (cached?.snapshot === snapshot) return cached.groups;
  const links = (snapshot.graph.fileEdges || []).filter((e): e is Edge => {
    if (!e || typeof e !== "object") return false;
    const v = e as Partial<Edge>;
    return typeof v.from === "string" && typeof v.to === "string";
  });
  const groups = (m.inputs.groups as string[][]).map((files) => {
    const members = new Set(files);
    // Both endpoints must belong to this SCC. A single arrow represents a unique direct file pair,
    // while the evidence list retains the individual collected source locations.
    const edges = [
      ...new Map(
        links
          .filter((e) => members.has(e.from) && members.has(e.to))
          .map((e) => [JSON.stringify([e.from, e.to]), e]),
      ).values(),
    ];
    return { files, edges };
  });
  groupCache.set(m, { snapshot, groups });
  return groups;
}

const steps = [
  ["import 관계 수집", "dependency-cruiser로 프로젝트 파일의 직접 참조 관계를 수집합니다."],
  ["방향 그래프 구성", "파일을 노드, 참조 관계를 방향성 간선으로 구성합니다."],
  ["순환 그룹 탐색", "Tarjan 알고리즘으로 서로 도달할 수 있는 강결합 요소(SCC)를 찾습니다."],
  [
    "선택 범위 집계",
    "두 개 이상의 파일 또는 자기 참조가 있는 그룹 중 선택 범위와 겹치는 그룹을 셉니다.",
  ],
];
export function CycleProcedure() {
  return (
    <>
      <div className="cycle-steps">
        {steps.map(([title, text], i) => (
          <div className="cycle-step" key={title}>
            <span className="cycle-step-num">{i + 1}</span>
            <div>
              <b>{title}</b>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="cycle-procedure-note">
        개별 순환 경로가 아니라 강결합 그룹의 수를 집계합니다. 한 그룹에 여러 순환 경로가 있어도
        1건입니다.
      </p>
    </>
  );
}

export function CycleGroupList({
  groups,
  openFile,
  heading = true,
}: {
  groups: Group[];
  openFile: (path: string) => void;
  heading?: boolean;
}) {
  if (!groups.length) return null;
  return (
    <div className="v1-cycle-list">
      {heading && <h4>순환 그룹</h4>}
      {groups.map(({ files, edges }, i) => {
        const mutual =
          files.length === 2 &&
          edges.some((e) => e.from === files[0] && e.to === files[1]) &&
          edges.some((e) => e.from === files[1] && e.to === files[0]);
        const self =
          files.length === 1 && edges.some((e) => e.from === files[0] && e.to === files[0]);
        return (
          <div key={JSON.stringify(files)} className="cycle-group">
            <span className="cycle-group-label">
              <i />
              그룹 {i + 1}
            </span>
            <div className="cycle-group-files">
              {files.map((path, j) => (
                <span className="v1-cycle-member" key={path}>
                  {j === 1 && mutual && (
                    <span
                      className="cycle-relation"
                      title="서로 직접 참조"
                      aria-label="서로 직접 참조"
                    >
                      ↔
                    </span>
                  )}
                  <button
                    type="button"
                    className="cycle-node"
                    title={path}
                    onClick={() => openFile(path)}
                  >
                    {filename(path)}
                  </button>
                </span>
              ))}
              {self && (
                <span className="cycle-relation" title="자기 참조" aria-label="자기 참조">
                  ↻
                </span>
              )}
            </div>
            <span className="v1-cycle-count">{files.length}개 파일</span>
          </div>
        );
      })}
    </div>
  );
}

function CycleGraphCard({
  group,
  index,
  inScope,
}: {
  group: Group;
  index: number;
  inScope: Set<string>;
}) {
  const markerId = "cycle-arrow-" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { files, edges } = group,
    n = files.length,
    w = 126,
    h = 34;
  // Keep the original compact 1–3 file diagram, and allow larger SCCs to grow rather than overlap.
  const width = n <= 3 ? 440 : Math.max(440, 2 * (n * 32 + 82));
  const height = n <= 2 ? 142 : n === 3 ? 190 : Math.max(190, 2 * (n * 21 + 59));
  const positions = new Map<string, Point>();
  if (n === 1) positions.set(files[0], { x: width / 2, y: height / 2 + 12 });
  else if (n === 2) {
    positions.set(files[0], { x: 94, y: height / 2 });
    positions.set(files[1], { x: width - 94, y: height / 2 });
  } else
    files.forEach((path, i) => {
      const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
      positions.set(path, {
        x: width / 2 + (width / 2 - 82) * Math.cos(angle),
        y: height / 2 + (height / 2 - 55) * Math.sin(angle),
      });
    });
  const anchor = (p: Point, dx: number, dy: number) => {
    const t = 1 / Math.max(Math.abs(dx) / (w / 2 + 3), Math.abs(dy) / (h / 2 + 3));
    return { x: p.x + dx * t, y: p.y + dy * t };
  };
  const pathFor = ({ from, to }: Edge) => {
    const p = positions.get(from)!,
      q = positions.get(to)!;
    if (from === to)
      return (
        "M" +
        (p.x - 28) +
        "," +
        (p.y - h / 2 - 2) +
        " C" +
        (p.x - 65) +
        "," +
        (p.y - 65) +
        " " +
        (p.x + 65) +
        "," +
        (p.y - 65) +
        " " +
        (p.x + 28) +
        "," +
        (p.y - h / 2 - 3)
      );
    const dx = q.x - p.x,
      dy = q.y - p.y,
      len = Math.hypot(dx, dy),
      a = anchor(p, dx, dy),
      b = anchor(q, -dx, -dy);
    const shift = edges.some((e) => e.from === to && e.to === from) ? 26 : 0;
    const cx = (a.x + b.x) / 2 - (dy / len) * shift,
      cy = (a.y + b.y) / 2 + (dx / len) * shift;
    return "M" + a.x + "," + a.y + " Q" + cx + "," + cy + " " + b.x + "," + b.y;
  };
  return (
    <div className="cycle-graph-card">
      <div className="cycle-graph-head">
        <span>순환 그룹 {index + 1}</span>
        <small>
          {n}개 파일 · {edges.length}개 그룹 내부 관계
        </small>
      </div>
      <div className="v1-cycle-graph-viewport">
        <svg
          viewBox={"0 0 " + width + " " + height}
          style={{ width, height, minWidth: n > 3 ? width : undefined, maxHeight: "none" }}
          role="img"
          aria-label={"순환 그룹 " + (index + 1) + " 직접 참조 관계"}
        >
          <defs>
            <marker
              id={markerId}
              markerWidth="7"
              markerHeight="7"
              refX="6"
              refY="3.5"
              orient="auto"
            >
              <path d="M0 0L7 3.5L0 7Z" fill="#dd8586" />
            </marker>
          </defs>
          {edges.map((e) => (
            <path
              key={JSON.stringify([e.from, e.to])}
              className="cycle-edge"
              data-from={e.from}
              data-to={e.to}
              d={pathFor(e)}
              markerEnd={"url(#" + markerId + ")"}
            >
              <title>{e.from + " → " + e.to}</title>
            </path>
          ))}
          {files.map((path) => {
            const p = positions.get(path)!,
              name = filename(path),
              label = name.length > 18 ? name.slice(0, 16) + "…" : name;
            return (
              <g key={path} className="v1-cycle-graph-node" data-path={path}>
                <title>
                  {path + " · " + (inScope.has(path) ? "선택 범위 내부" : "선택 범위 외부")}
                </title>
                <rect
                  className={inScope.has(path) ? "node-circle" : "node-outside"}
                  x={p.x - w / 2}
                  y={p.y - h / 2}
                  width={w}
                  height={h}
                  rx="5"
                />
                <text className="node-text" x={p.x} y={p.y + 4}>
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {!edges.length && (
        <p className="v1-cycle-graph-missing">그룹 내부 직접 참조 관계가 수집되지 않았습니다.</p>
      )}
    </div>
  );
}

export function CycleGraphs({
  groups,
  m,
  scope,
  snapshot,
}: {
  groups: Group[];
  m: Metric | undefined;
  scope: Scope;
  snapshot: Snapshot;
}) {
  if (m?.status !== "measured")
    return <p className="v1-muted">{m?.reason || "순환 관계 측정 데이터 없음"}</p>;
  if (!groups.length)
    return m.value === 0 ? (
      <div className="cycle-graph-empty">선택 범위와 겹치는 순환 그룹이 없습니다.</div>
    ) : (
      <p className="v1-muted">순환 그룹의 구성 정보가 수집되지 않았습니다.</p>
    );
  const inScope = new Set(
    scope.paths || (scope.kind === "root" ? snapshot.files.map((f) => f.path) : [scopePath(scope)]),
  );
  return (
    <>
      <div className="cycle-graph-list">
        {groups.map((group, index) => (
          <CycleGraphCard
            key={JSON.stringify(group.files)}
            group={group}
            index={index}
            inScope={inScope}
          />
        ))}
      </div>
      <div className="cycle-legend">
        <span>
          <i />
          선택 범위 내부 파일
        </span>
        <span>
          <i className="outside" />
          선택 범위 외부 파일
        </span>
      </div>
      <div className="cycle-graph-note">
        화살표는 수집된 직접 참조 관계입니다. 동일한 파일 쌍의 여러 참조 위치는 위 근거 위치에서
        확인할 수 있습니다.
      </div>
    </>
  );
}
