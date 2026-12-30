import { useMemo, useState } from "react";
import data from "virtual:migration-data";
import { Back } from "./ui";
import { StructureVerification } from "./StructureVerification";
import { PhaseEvidenceView } from "./PhaseEvidenceView";
import "./migration-verification.css";

const statuses = ["NOT RUN", "FAIL", "PASS", "N/A"] as const;
function sourceUrl(path: string, commit: string) {
  return (
    "https://github.com/Geumjeongyahak/Frontend/blob/" +
    commit +
    "/" +
    path.split("/").map(encodeURIComponent).join("/")
  );
}
export function MigrationVerification({ onBack }: { onBack: () => void }) {
  const [business, setBusiness] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const names = useMemo(() => new Map(data.businesses.map((b) => [b.id, b])), []);
  const roles = useMemo(
    () => [...new Set(data.scenarios.map((s) => s.role).filter(Boolean))].sort(),
    [],
  );
  const results = data.scenarios.filter((s) => {
    const b = names.get(s.businessId);
    const routes = data.routes.filter((r) => r.scenarioIds.includes(s.id));
    const haystack = [s.id, s.businessId, s.role, s.expected, b?.name, ...routes.map((r) => r.url)]
      .join(" ")
      .toLocaleLowerCase();
    return (
      (!business || s.businessId === business) &&
      (!role || s.role === role) &&
      (!status || s.status === status) &&
      haystack.includes(query.trim().toLocaleLowerCase())
    );
  });
  function reset() {
    setBusiness("");
    setRole("");
    setStatus("");
    setQuery("");
  }
  return (
    <div className="v1-fullpage migration-verify">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>마이그레이션 검증</h1>
        <p>
          빌드 시점의 검증 계획과 실행 기록입니다. 선택한 공식 측정점의 검사 결과와 별도로
          표시합니다.
        </p>
      </header>
      <main className="v1-page-content">
        <PhaseEvidenceView evidence={data.phaseEvidence} />
        {!data.available ? (
          <p role="status">검증 매트릭스가 없거나 형식을 확인할 수 없습니다.</p>
        ) : (
          <>
            <section aria-labelledby="migration-baseline">
              <h2 id="migration-baseline">빌드 기준</h2>
              <dl className="migration-metadata">
                <div>
                  <dt>서비스 기준 SHA</dt>
                  <dd>{data.baseline || "미확인"}</dd>
                </div>
                <div>
                  <dt>조사 기준 SHA</dt>
                  <dd>{data.inventoryCommit || "미확인"}</dd>
                </div>
                <div>
                  <dt>빌드 SHA</dt>
                  <dd>{data.buildCommit || "미확인"}</dd>
                </div>
                <div>
                  <dt>진행 중 PR</dt>
                  <dd>{data.pr ? "#" + data.pr : "미기록"}</dd>
                </div>
                <div>
                  <dt>마지막 기록된 병합</dt>
                  <dd>
                    {data.lastMerged
                      ? "#" + data.lastMerged.pr + " · " + data.lastMerged.commit
                      : "미기록"}
                  </dd>
                </div>
              </dl>
              <ul className="migration-counts" aria-label="상태별 시나리오 수">
                {statuses.map((s) => (
                  <li key={s}>
                    {s} <strong>{data.scenarios.filter((x) => x.status === s).length}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <StructureVerification data={data} />
            <section aria-labelledby="migration-scenarios">
              <h2 id="migration-scenarios">시나리오 조회</h2>
              <div className="migration-filters">
                <label>
                  업무
                  <select
                    aria-label="업무"
                    value={business}
                    onChange={(e) => setBusiness(e.target.value)}
                  >
                    <option value="">전체 업무</option>
                    {data.businesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.id} · {b.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  역할
                  <select aria-label="역할" value={role} onChange={(e) => setRole(e.target.value)}>
                    <option value="">전체 역할</option>
                    {roles.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label>
                  상태
                  <select
                    aria-label="상태"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="">전체 상태</option>
                    {statuses.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  시나리오 검색
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="업무, 경로, 기대 결과"
                  />
                </label>
                <button type="button" onClick={reset}>
                  필터 초기화
                </button>
              </div>
              <p role="status" aria-live="polite">
                {results.length}개 시나리오
              </p>
              {results.length === 0 && <p>조건에 맞는 시나리오가 없습니다.</p>}
              <div className="migration-list migration-scenarios">
                {results.map((s) => {
                  const b = names.get(s.businessId);
                  const routes = data.routes.filter((r) => r.scenarioIds.includes(s.id));
                  const sources = [
                    ...new Set([
                      ...(b?.sources || []),
                      ...routes.map((r) => r.file).filter(Boolean),
                    ]),
                  ];
                  return (
                    <details key={s.id}>
                      <summary>
                        <strong>{s.id}</strong> · {s.businessId} {b?.name} · {s.role} · {s.status}
                      </summary>
                      <dl>
                        <div>
                          <dt>검사 수준</dt>
                          <dd>{s.level}</dd>
                        </div>
                        <div>
                          <dt>기대 결과</dt>
                          <dd>{s.expected || "미기록"}</dd>
                        </div>
                        <div>
                          <dt>실행 근거</dt>
                          <dd>
                            {s.evidence ? (
                              <>
                                {s.evidence.commit}
                                {s.evidence.paths.map((p) => (
                                  <a key={p} href={sourceUrl(p, s.evidence!.commit)}>
                                    {p}
                                  </a>
                                ))}
                              </>
                            ) : (
                              "미기록"
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>현재 사유</dt>
                          <dd>{s.reason || "미기록"}</dd>
                        </div>
                        <div>
                          <dt>재개 조건</dt>
                          <dd>{s.resumeWhen || "미기록"}</dd>
                        </div>
                        <div>
                          <dt>관련 경로</dt>
                          <dd>{routes.length ? routes.map((r) => r.url).join(", ") : "미기록"}</dd>
                        </div>
                        <div>
                          <dt>소스</dt>
                          <dd>
                            {sources.length && data.inventoryCommit
                              ? sources.map((p) => (
                                  <a key={p} href={sourceUrl(p, data.inventoryCommit!)}>
                                    {p}
                                  </a>
                                ))
                              : "미기록"}
                          </dd>
                        </div>
                      </dl>
                    </details>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
