import { snapshotIndex, type Location, type Snapshot } from "./model";

export type Endpoint = {
  id: string;
  title: string;
  path: string;
  kind: "file" | "fn" | "class";
  declaration?: Location;
};
export type RelationEvidence = { from: Endpoint; to: Endpoint; location?: Location; kind: string };

export function relationEndpoint(id: string, snapshot: Snapshot, fallbackPath?: string): Endpoint {
  const fn = snapshotIndex(snapshot).functions.get(id);
  if (fn)
    return {
      id,
      title: fn.name + "()",
      path: fn.location.path,
      kind: "fn",
      declaration: fn.location,
    };
  const cls = snapshotIndex(snapshot).classes.get(id);
  if (cls)
    return {
      id,
      title: cls.name,
      path: cls.location.path,
      kind: "class",
      declaration: cls.location,
    };
  const path = fallbackPath || id;
  return { id, title: path.split("/").at(-1) || path, path, kind: "file" };
}

export function rangeLabel(start?: number, end?: number) {
  return start ? (end && end !== start ? "Lines " + start + "–" + end : "Line " + start) : "";
}
export function relationLabel(kind: string) {
  const labels: Record<string, string> = {
    import: "파일 import",
    export: "파일 export",
    "dynamic-import": "동적 import",
    "resolved-call": "직접 함수 호출",
    heritage: "클래스 상속",
    "type-reference": "타입 참조",
    "method-call": "메서드 호출",
    new: "클래스 인스턴스 생성",
    "static-reference": "정적 멤버 참조",
    "정적 관계": "정적 참조",
  };
  return labels[kind] || kind;
}
export function highlightCodeLine(line: string) {
  const tokens = line.split(
    /(\/\/.*$|'[^']*'|"[^"]*"|`[^`]*`|\b(?:import|export|const|let|function|class|return|if|else|for|switch|case|default|type|number|string|boolean|new|private|extends|async|await|try|catch|throw|from)\b|\b\d+\b)/g,
  );
  return tokens.map((t, i) => (
    <span
      key={i}
      className={
        /^\/\//.test(t)
          ? "v1-code-comment"
          : /^['"`]/.test(t)
            ? "v1-code-string"
            : /^\d+$/.test(t)
              ? "v1-code-number"
              : /^(import|export|const|let|function|class|return|if|else|for|switch|case|default|type|number|string|boolean|new|private|extends|async|await|try|catch|throw|from)$/.test(
                    t,
                  )
                ? "v1-code-keyword"
                : ""
      }
    >
      {t}
    </span>
  ));
}
