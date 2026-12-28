import { useSource, SourceStatus } from "./useSource";
import { useEffect, useCallback, useRef, useState, type RefObject } from "react";
import {
  defs,
  scopeName,
  scopePath,
  type MetricKey,
  type Report,
  type Scope,
  type Location,
} from "./model";
import { Back, Icon, Section } from "./ui";
import { highlightCodeLine, rangeLabel, relationLabel, type RelationEvidence } from "./Relation";

type Anchor = { location: Location; role: "reference" | "declaration" | "duplicate" };
type Pane = { path: string; role: string; anchors: Anchor[]; note?: string };

function CodePane({
  pane,
  report,
  paired,
  pageRef,
}: {
  pane: Pane;
  report: Report;
  paired: boolean;
  pageRef: RefObject<HTMLDivElement | null>;
}) {
  const { source, state, retry } = useSource(report, pane.path);
  const lines = source?.replace(/\r\n/g, "\n").split("\n") || [];
  if (lines.at(-1) === "") lines.pop();
  const codeRef = useRef<HTMLDivElement>(null);
  const jump = useCallback(
    (animate = false) => {
      const code = codeRef.current,
        page = pageRef.current;
      if (!code || !page) return;
      const preferred =
        code.querySelector<HTMLElement>(".v1-code-line.reference") ||
        code.querySelector<HTMLElement>(".v1-code-line.declaration");
      const line = preferred || code.querySelector<HTMLElement>(".v1-code-line");
      if (!line) return;
      if (paired) {
        code.scrollTo({
          top: Math.max(0, line.offsetTop - 48),
          behavior:
            animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "smooth"
              : "instant",
        });
        return;
      }
      if (!animate && !preferred) return;
      const viewport = page.getBoundingClientRect(),
        headerBottom = page.querySelector("header")?.getBoundingClientRect().bottom ?? viewport.top,
        bounds = line.getBoundingClientRect();
      if (!animate && bounds.top >= headerBottom + 8 && bounds.bottom <= viewport.bottom - 12)
        return;
      page.scrollTo({
        top: Math.max(0, page.scrollTop + bounds.top - headerBottom - 16),
        behavior:
          animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "smooth"
            : "instant",
      });
    },
    [pageRef, paired],
  );
  useEffect(() => {
    const frame = requestAnimationFrame(() => jump());
    return () => cancelAnimationFrame(frame);
  }, [pane.path, jump, source]);
  const name = pane.path.split("/").at(-1) || pane.path;
  return (
    <div className="source-box v1-relation-source-box" data-path={pane.path} data-role={pane.role}>
      <div className="source-caption evidence-file-header">
        <span className="evidence-file-icon node-icon node-file">
          <Icon name="file" />
        </span>
        <span className="evidence-file-identity">
          <b>{name}</b>
          {pane.path !== name && <span className="evidence-file-path">{pane.path}</span>}
        </span>
        <span className="evidence-file-meta">
          <span className="v1-relation-role">{pane.role}</span>
          <span className="evidence-file-range">
            {pane.anchors
              .filter((a) => a.location.startLine)
              .map((a, i) => (
                <span
                  key={i}
                  className={
                    a.role === "declaration" ? "v1-declaration-range" : "evidence-line-range"
                  }
                >
                  {a.role === "duplicate" ? "중복 " : a.role === "reference" ? "참조 " : "선언 "}
                  {rangeLabel(a.location.startLine, a.location.endLine)}
                </span>
              ))}
            {source !== undefined && <span className="context-line-range">{lines.length}줄</span>}
          </span>
        </span>
      </div>
      {source === undefined ? (
        <div className="v1-relation-missing">
          <SourceStatus state={state} retry={retry} />
        </div>
      ) : (
        <>
          <div
            ref={codeRef}
            className="source-code v1-source-code"
            tabIndex={0}
            aria-label={pane.path + " 전체 코드"}
          >
            {lines.map((line, i) => {
              const n = i + 1,
                active = pane.anchors.filter(
                  (a) =>
                    a.location.startLine != null &&
                    n >= a.location.startLine &&
                    n <= (a.location.endLine ?? a.location.startLine),
                ),
                reference = active.some((a) => a.role === "reference" || a.role === "duplicate"),
                declaration = active.some((a) => a.role === "declaration");
              return (
                <div
                  key={i}
                  data-line={n}
                  className={
                    "v1-code-line" +
                    (reference || declaration ? " highlighted" : "") +
                    (reference ? " reference" : "") +
                    (declaration ? " declaration" : "")
                  }
                >
                  <span>{n}</span>
                  <code>{highlightCodeLine(line)}</code>
                </div>
              );
            })}
          </div>
          <div className="source-footer">
            <span>{pane.note || "파일 전체 원문"}</span>
            <button type="button" className="source-jump" onClick={() => jump(true)}>
              {pane.anchors.some((a) => a.location.startLine)
                ? "근거 위치로 이동"
                : "시작 위치로 이동"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function RelationPage({
  relation,
  report,
  scope,
  keyName,
  onBack,
}: {
  relation: RelationEvidence;
  report: Report;
  scope: Scope;
  keyName: MetricKey;
  onBack: () => void;
}) {
  const { from, to, location, kind } = relation,
    pageRef = useRef<HTMLDivElement>(null),
    [expanded, setExpanded] = useState(true);
  // Only a location explicitly collected for the import/call is a reference highlight.
  // A symbol declaration has its own collected location; a file-only target has none.
  const reference: Anchor[] = location?.startLine ? [{ location, role: "reference" }] : [];
  const declaration: Anchor[] = to.declaration?.startLine
    ? [{ location: { ...to.declaration, endLine: to.declaration.startLine }, role: "declaration" }]
    : [];
  const sourcePath = location?.path || from.path,
    targetPath = to.path,
    paired = sourcePath !== targetPath;
  const panes: Pane[] = paired
    ? [
        {
          path: sourcePath,
          role: "참조하는 파일",
          anchors: reference,
          note: reference.length ? "참조 위치의 전체 원문" : "참조 위치 미수집",
        },
        {
          path: targetPath,
          role: "참조 대상 파일",
          anchors: declaration,
          note: declaration.length ? "대상 선언의 전체 원문" : "대상 파일 원문 · 선언 위치 미수집",
        },
      ]
    : [
        {
          path: sourcePath,
          role: "동일 파일 내 참조 관계",
          anchors: [...reference, ...declaration],
          note: declaration.length
            ? "같은 파일의 참조 위치와 대상 선언"
            : "같은 파일의 참조 위치 및 전체 원문",
        },
      ];
  const title = from.title + " → " + to.title,
    subtitle = sourcePath === targetPath ? sourcePath : sourcePath + " → " + targetPath;
  return (
    <div
      ref={pageRef}
      className={
        "v1-fullpage v1-source-page source-dialog v1-relation-page" + (paired ? " paired" : "")
      }
    >
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <div className="v1-source-title-row">
          <div>
            <h1>
              <Icon name={from.kind} />
              {title}
            </h1>
            <p>{subtitle}</p>
          </div>
          <div className="evidence-provenance">
            <div className="evidence-kind">{defs[keyName].label} 근거</div>
            <small>
              {scopePath(scope) || scopeName(scope)} · {report.commit?.slice(0, 7) || "커밋 미수집"}
            </small>
          </div>
        </div>
      </header>
      <main className="v1-page-content">
        <section className="inspector-summary">
          <div className="inspector-facts">
            <div className="inspector-fact">
              <small>참조 종류</small>
              <b>{relationLabel(kind)}</b>
            </div>
            <div className="inspector-fact">
              <small>참조 위치</small>
              <b>{rangeLabel(location?.startLine, location?.endLine) || "미수집"}</b>
            </div>
          </div>
        </section>
        <Section title="코드 및 측정 정보">
          <section className="inspector-group evidence-comparison-group v1-relation-group">
            <details className="code-reveal evidence-group-reveal" open={expanded}>
              <summary
                onClick={(e) => {
                  e.preventDefault();
                  setExpanded((v) => !v);
                }}
              >
                <span className="v1-relation-summary">
                  <Icon name="file" />
                  참조 코드 보기
                </span>
                <span className="evidence-group-action">{panes.length}개 파일</span>
                <span className="ev-chevron">
                  <Icon name="right" />
                </span>
              </summary>
              {expanded && (
                <div className="code-content">
                  <div className={"source-pair" + (paired ? "" : " one")}>
                    {panes.map((pane) => (
                      <CodePane
                        key={pane.path}
                        pane={pane}
                        report={report}
                        paired={paired}
                        pageRef={pageRef}
                      />
                    ))}
                  </div>
                  <p className="source-note">
                    <i />
                    <span>
                      {reference.length
                        ? "강조된 참조 위치는 수집된 원문과 줄 번호를 사용합니다."
                        : "참조 줄 번호가 수집되지 않아 원문만 표시합니다."}
                      {declaration.length
                        ? " 대상 선언은 파란색으로 구분합니다."
                        : " 대상 선언 위치는 추정하지 않습니다."}
                    </span>
                  </p>
                </div>
              )}
            </details>
          </section>
        </Section>
      </main>
    </div>
  );
}

export function DuplicatePage({
  blocks,
  report,
  scope,
  onBack,
}: {
  blocks: Location[];
  report: Report;
  scope: Scope;
  onBack: () => void;
}) {
  const pageRef = useRef<HTMLDivElement>(null),
    [expanded, setExpanded] = useState(true);
  const panes: Pane[] = blocks.map((b, i) => ({
    path: b.path,
    role: "중복 위치 " + (i + 1),
    anchors: [{ location: b, role: "duplicate" }],
    note: "SonarQube에서 보고한 중복 코드 위치",
  }));
  const paired = panes.length > 1;
  return (
    <div
      ref={pageRef}
      className={
        "v1-fullpage v1-source-page source-dialog v1-relation-page v1-duplicate-page" +
        (paired ? " paired" : "")
      }
    >
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <div className="v1-source-title-row">
          <div>
            <h1>
              <Icon name="file" />
              중복 코드 비교
            </h1>
            <p>{blocks.map((b) => b.path.split("/").at(-1)).join(" · ")}</p>
          </div>
          <div className="evidence-provenance">
            <div className="evidence-kind">코드 중복률 근거</div>
            <small>
              {scopePath(scope) || scopeName(scope)} · {report.commit?.slice(0, 7) || "커밋 미수집"}
            </small>
          </div>
        </div>
      </header>
      <main className="v1-page-content">
        <section className="inspector-summary">
          <p className="inspector-description">
            동일한 SonarQube 중복 그룹의 실제 원문 및 줄 범위입니다. 선택 범위 밖의 중복 상대도 함께
            보여 줍니다.
          </p>
          <div className="inspector-facts">
            <div className="inspector-fact">
              <small>중복 위치</small>
              <b>{blocks.length}개</b>
            </div>
            <div className="inspector-fact">
              <small>대상 파일</small>
              <b>{new Set(blocks.map((b) => b.path)).size}개</b>
            </div>
            <div className="inspector-fact">
              <small>중복 줄 범위</small>
              <b>
                {[...new Set(blocks.map((b) => rangeLabel(b.startLine, b.endLine)))].join(" · ")}
              </b>
            </div>
          </div>
        </section>
        <Section title="코드 및 측정 정보">
          <section className="inspector-group evidence-comparison-group v1-relation-group">
            <details className="code-reveal evidence-group-reveal" open={expanded}>
              <summary
                onClick={(e) => {
                  e.preventDefault();
                  setExpanded((x) => !x);
                }}
              >
                <span className="v1-relation-summary">
                  <Icon name="file" />
                  중복 코드 보기
                </span>
                <span className="evidence-group-action">{blocks.length}개 위치</span>
                <span className="ev-chevron">
                  <Icon name="right" />
                </span>
              </summary>
              {expanded && (
                <div className="code-content">
                  <div className={"source-pair" + (paired ? "" : " one")}>
                    {panes.map((pane, i) => (
                      <CodePane
                        key={i}
                        pane={pane}
                        report={report}
                        paired={paired}
                        pageRef={pageRef}
                      />
                    ))}
                  </div>
                  <p className="source-note">
                    <i />
                    <span>
                      강조된 줄은 SonarQube에서 제공한 중복 구간입니다. 수집되지 않은 파일의 원문은
                      대체하지 않습니다.
                    </span>
                  </p>
                </div>
              )}
            </details>
          </section>
        </Section>
      </main>
    </div>
  );
}
