import { scopePath, snapshotIndex, type Snapshot, type Scope, type Location } from "./model";

function contains(loc: Location, line: number, column?: number) {
  const { startLine, endLine, startColumn, endColumn } = loc;
  if (!startLine || line < startLine || line > (endLine ?? startLine)) return false;
  if (column === undefined) return true;
  if (line === startLine && startColumn !== undefined && column < startColumn) return false;
  return !(line === (endLine ?? startLine) && endColumn !== undefined && column >= endColumn);
}

// S3776 issues describe a function. Use the innermost unambiguous function
// enclosing the issue, so a child callback is not counted as a class method.
export function cognitiveIssues(snapshot: Snapshot, scope: Scope) {
  const paths = new Set(scope.paths ?? [scopePath(scope)]);
  const allowed =
    scope.kind === "fn"
      ? new Set([scope.id])
      : scope.kind === "class"
        ? new Set(snapshotIndex(snapshot).classes.get(scope.id)?.methods ?? [])
        : null;
  const inFile = allowed ? snapshot.functions.filter((f) => paths.has(f.location.path)) : [];
  return snapshot.issues.sonar.filter((issue) => {
    if (issue.rule !== "typescript:S3776" || !issue.textRange) return false;
    const path = issue.component.slice(issue.component.lastIndexOf(":") + 1);
    if (!paths.has(path)) return false;
    if (!allowed) return true;
    const range = issue.textRange;
    const column =
      "startOffset" in range && typeof range.startOffset === "number"
        ? range.startOffset + 1
        : undefined;
    const candidates = inFile.filter(
      (f) => f.location.path === path && contains(f.location, range.startLine, column),
    );
    if (candidates.length === 1) return allowed.has(candidates[0].id);
    const inner = candidates.filter(({ location: l }) =>
      candidates.every(({ location: other }) => {
        if (l === other) return true;
        if (!l.startLine || !l.endLine || !other.startLine || !other.endLine) return false;
        if (l.startLine === other.startLine && l.endLine === other.endLine && column === undefined)
          return false;
        return (
          (l.startLine > other.startLine ||
            (l.startLine === other.startLine &&
              (l.startColumn ?? 0) >= (other.startColumn ?? 0))) &&
          (l.endLine < other.endLine ||
            (l.endLine === other.endLine &&
              (l.endColumn ?? Infinity) <= (other.endColumn ?? Infinity)))
        );
      }),
    );
    return inner.length === 1 && allowed.has(inner[0].id);
  });
}
