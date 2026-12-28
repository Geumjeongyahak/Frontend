import type { Snapshot } from "./model";
import { Section } from "./ui";
export function BrowserEvidence({ analysis: a }: { analysis: Snapshot["analysis"] }) {
  const b = a.browser,
    v = b?.visual;
  return (
    <Section title="격리 환경 기능·화면 검사">
      {b ? (
        <>
          <p>
            Playwright {b.version} · 기능 테스트 {b.passed}개 통과 ·{" "}
            {(b.durationMs / 1000).toFixed(1)}초
          </p>
          {b.cases.map((c, i) => (
            <p key={i}>
              {c.title} · {c.durationMs}ms
            </p>
          ))}
        </>
      ) : (
        <p>기능 검사 정보 미수집</p>
      )}
      {v ? (
        <>
          <p>
            FE {v.frontendCommit.slice(0, 7)} · BE {v.backendCommit.slice(0, 7)} · Chromium{" "}
            {v.browserVersion} · {v.viewport.width} × {v.viewport.height} · {v.locale} ·{" "}
            {v.timezoneId}
          </p>
          {v.screens.map((s) => (
            <details key={s.name} className="quality-metadata">
              <summary>
                {s.name === "login" ? "로그인" : "교실"} ·{" "}
                {s.status === "passed" ? "기준 이미지 비교 통과" : "최초 캡처"}
                {s.maxDiffPixelRatio != null
                  ? " · 허용 차이 " + s.maxDiffPixelRatio * 100 + "%"
                  : ""}
              </summary>
              <p>캡처 SHA-256 · {s.actualSha256}</p>
              {s.baselineSha256 && <p>기준 SHA-256 · {s.baselineSha256}</p>}
            </details>
          ))}
        </>
      ) : (
        <p>화면별 캡처·비교 여부 미확인</p>
      )}
    </Section>
  );
}
