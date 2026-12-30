import type { PhaseEvidence } from "./migration-types";

function assignedModel(assignment: PhaseEvidence["progress"]["completed"][number]["assignment"]) {
  if (assignment === "luna-high") return "GPT-6 Luna High";
  if (assignment === "astra-medium") return "GPT-6.3 Astra Medium";
  return "미기록";
}

export function PhaseEvidenceView({ evidence }: { evidence?: PhaseEvidence }) {
  const fsd = evidence?.fsd;
  const progress = evidence?.progress;
  const measurements = evidence?.performance ?? [];
  const completed = progress?.completed ?? [];
  const luna = completed.filter((entry) => entry.assignment === "luna-high").length;
  const astra = completed.filter((entry) => entry.assignment === "astra-medium").length;
  return (
    <section aria-labelledby="phase-evidence">
      <h2 id="phase-evidence">빌드 시점 검사와 진행 기록</h2>
      <p>
        공식 품질 이력은 별도 측정점입니다. 아래 결과는 이 뷰어 빌드 시점의 작업 트리와 기록 파일을
        사용합니다.
      </p>
      <dl className="migration-metadata">
        <div>
          <dt>현재 체크아웃 FSD 검사</dt>
          <dd>
            {!fsd || fsd.status === "unknown"
              ? "미확인"
              : fsd.status === "pass"
                ? "통과 · 위반 0건"
                : "위반 " + fsd.count + "건"}
          </dd>
        </div>
        <div>
          <dt>기록된 진행 작업</dt>
          <dd>
            {progress?.available
              ? [
                  progress.phase !== null ? "Phase " + progress.phase : "단계 미기록",
                  progress.task || "작업 미기록",
                  progress.status || "상태 미기록",
                  progress.pr ? "PR #" + progress.pr : "PR 미기록",
                ].join(" · ")
              : "미확인"}
          </dd>
        </div>
      </dl>
      {progress?.available && (
        <>
          <h3>병합 PR의 모델 배정</h3>
          <p>
            GPT-6 Luna High {luna}건 · GPT-6.3 Astra Medium {astra}건 · 미기록{" "}
            {completed.length - luna - astra}건
          </p>
          <p>실제 실행 모델과 추론 수준, 사용량, 정책 준수 여부는 확인할 수 없습니다.</p>
          <details>
            <summary>병합 PR 및 검증 기록 · {completed.length}건</summary>
            <p>progress.json에 기록된 병합 정보입니다. 공식 측정 성공 여부를 대신하지 않습니다.</p>
            <ul>
              {[...completed].reverse().map((entry) => (
                <li key={entry.task + ":" + entry.pr}>
                  {entry.task} ·{" "}
                  <a href={`https://github.com/Geumjeongyahak/Frontend/pull/${entry.pr}`}>
                    PR #{entry.pr}
                  </a>{" "}
                  · <code>{entry.commit}</code>
                  <div>
                    배정 {assignedModel(entry.assignment)} · 검증 {entry.checks || "미기록"} · 리뷰{" "}
                    {entry.review || "미기록"}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
      <h3>P0·P1 화면 측정 기준</h3>
      <p>각 경로와 해상도의 기록된 중앙값입니다. 실행 조건이 다른 결과는 직접 비교하지 않습니다.</p>
      {(["P0", "P1"] as const).map((phase) => {
        const rows = measurements.filter((item) => item.phase === phase);
        return (
          <details key={phase}>
            <summary>
              {phase} 측정 · {rows.length ? rows.length + "건" : "미확인"}
            </summary>
            {rows.map((row, index) => (
              <details key={row.revision + row.route + row.width + ":" + index}>
                <summary>
                  {row.route} · {row.width}×{row.height}
                </summary>
                <p>
                  기준 SHA <code>{row.revision}</code>
                </p>
                {(["cold", "warm"] as const).map((kind) => {
                  const m = row[kind];
                  return (
                    <p key={kind}>
                      {kind === "cold" ? "첫 진입" : "재방문"} · {Math.round(m.loadMs)} ms ·{" "}
                      {m.requests} 요청 · 전송 {m.transferBytes} B · JS {m.jsEncodedBytes} B · 넘침{" "}
                      {m.overflowPx} px
                    </p>
                  );
                })}
              </details>
            ))}
          </details>
        );
      })}
    </section>
  );
}
