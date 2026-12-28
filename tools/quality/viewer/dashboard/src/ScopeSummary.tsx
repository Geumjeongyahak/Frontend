import { useEvaluation } from "./Evaluation";
import { memo } from "react";
import {
  type Report,
  type Scope,
  type Provider,
  type CoverageKind,
  type Snapshot,
  scopePath,
  scopeName,
  kindLabel,
  num,
  metric,
  statusLabel,
  support,
  snapshotIndex,
  fileLines,
} from "./model";
import { Badge } from "./ui";

function lineCount(snapshot: Snapshot, paths: Set<string>) {
  const fileIndex = new Map(snapshot.files.map((f) => [f.path, f]));
  let total = 0;
  for (const path of paths) {
    const f = fileIndex.get(path),
      lines = f && fileLines(f);
    if (lines === undefined) return null;
    total += lines;
  }
  return total;
}

function ScopeCounts({ snapshot, scope }: { snapshot: Snapshot; scope: Scope }) {
  if (scope.kind === "fn") return <span>{num(scope.metrics.lines?.value)}줄</span>;
  if (scope.kind === "class") {
    const { classes, scopes } = snapshotIndex(snapshot);
    const methods = classes.get(scope.id)?.methods ?? [];
    const lines = methods.map((id) => scopes.get(id)?.metrics.lines?.value);
    const total = lines.every((n) => typeof n === "number")
      ? lines.reduce<number>((a, b) => a + (b || 0), 0)
      : null;
    return (
      <>
        <span>{num(scope.metrics.methodCount?.value)}개 메서드</span>
        <span>{total == null ? "미측정" : num(total) + "줄 (메서드)"}</span>
      </>
    );
  }
  const paths = new Set(scope.paths || [scopePath(scope)]);
  const count = snapshot.functions.filter((f) => paths.has(f.location.path)).length;
  return (
    <>
      {scope.kind !== "file" && <span>{paths.size}개 파일</span>}
      <span>
        {num(scope.kind === "file" ? scope.metrics.fileLines?.value : lineCount(snapshot, paths))}줄
      </span>
      <span>{count}개 함수</span>
    </>
  );
}
export const ScopeSummary = memo(function ScopeSummary({
  view,
  scope,
  provider,
  coverage,
}: {
  view: Report;
  scope: Scope;
  provider: Provider;
  coverage: CoverageKind;
}) {
  const { status } = useEvaluation();
  const keys = support[scope.kind];
  const scMetrics = keys.map((k) => metric(scope, k, provider, coverage));
  const statuses = scMetrics.map((m, i) => status(m, keys[i]));
  const scopeStatus = statuses.includes("bad")
    ? "bad"
    : statuses.includes("warn")
      ? "warn"
      : statuses.includes("good")
        ? "good"
        : "neutral";
  return (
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
          <ScopeCounts snapshot={view.snapshot} scope={scope} />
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
  );
});
