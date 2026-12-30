import { useState } from "react";
import type { InspectorData } from "./migration-types";
import { Back } from "./ui";
import "./inspector.css";

function github(revision: string, path: string, lines = "") {
  return (
    "https://github.com/Geumjeongyahak/Frontend/blob/" +
    revision +
    "/" +
    path.split("/").map(encodeURIComponent).join("/") +
    lines
  );
}

export function ArchitectureInspector({
  data,
  onBack,
}: {
  data?: InspectorData;
  onBack: () => void;
}) {
  const [screenId, setScreenId] = useState("");
  const [regionId, setRegionId] = useState("");
  const screen = data?.screens.find((s) => s.id === screenId) ?? data?.screens[0];
  const region = screen?.regions.find((r) => r.id === regionId);
  return (
    <div className="v1-fullpage inspector-page">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>Architecture Inspector</h1>
        <p>측정 화면의 영역과 해당 커밋의 소스 및 업무 근거를 탐색합니다.</p>
      </header>
      <main className="v1-page-content">
        {data?.status !== "available" || !data.revision || !screen ? (
          <p role="status">공개 승인과 측정 커밋이 확인된 화면 자료가 없습니다.</p>
        ) : (
          <>
            <label>
              화면
              <select
                value={screen.id}
                onChange={(e) => {
                  setScreenId(e.target.value);
                  setRegionId("");
                }}
              >
                {data.screens.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} · {s.role}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {screen.route} · {screen.state} · {screen.viewport.width} × {screen.viewport.height} ·
              스크롤 {screen.scroll.x}, {screen.scroll.y}
            </p>
            <p>{data.kind === "historical" ? "과거 병합 자료" : "현재 빌드 자료"}</p>
            <p>
              측정 SHA <code>{data.revision}</code>
            </p>
            <p>
              뷰어 빌드 SHA <code>{data.buildRevision ?? data.revision}</code>
            </p>
            <p>
              PNG SHA-256 <code>{screen.imageSha256 || "미확인"}</code>
            </p>
            <div
              className="inspector-image"
              style={{ aspectRatio: screen.viewport.width + " / " + screen.viewport.height }}
            >
              <img src={screen.image} alt={screen.title + " 캡처"} />
              {screen.regions.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className={regionId === r.id ? "selected" : ""}
                  aria-label={r.label}
                  aria-pressed={regionId === r.id}
                  onClick={() => setRegionId(r.id)}
                  style={{
                    left: (r.box.x / screen.viewport.width) * 100 + "%",
                    top: (r.box.y / screen.viewport.height) * 100 + "%",
                    width: (r.box.width / screen.viewport.width) * 100 + "%",
                    height: (r.box.height / screen.viewport.height) * 100 + "%",
                  }}
                />
              ))}
            </div>
            <label>
              화면 영역
              <select value={regionId} onChange={(e) => setRegionId(e.target.value)}>
                <option value="">영역 선택</option>
                {screen.regions.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            {region && (
              <section aria-label="선택 영역 근거">
                <h2>{region.label}</h2>
                {region.source ? (
                  <>
                    <p>
                      Layer {region.source.layer} · Slice {region.source.slice} · Segment{" "}
                      {region.source.segment}
                    </p>
                    <a
                      href={github(
                        data.revision,
                        region.source.path,
                        "#L" + region.source.startLine + "-L" + region.source.endLine,
                      )}
                    >
                      {region.source.path}:{region.source.startLine}–{region.source.endLine}
                    </a>
                    <details>
                      <summary>시간표 선택 함수 호출 근거</summary>
                      <p>화면 파일의 명시적 import와 함수 호출을 측정 SHA에서 확인합니다.</p>
                      <ul>
                        {region.source.functions?.map(({ name, declaration }) => (
                          <li key={name}>
                            {declaration ? (
                              <a
                                href={github(
                                  data.revision!,
                                  declaration.path,
                                  "#L" + declaration.startLine + "-L" + declaration.endLine,
                                )}
                              >
                                {name} · {declaration.path}:{declaration.startLine}–
                                {declaration.endLine}
                              </a>
                            ) : (
                              <>{name} · 미확인</>
                            )}
                          </li>
                        ))}
                      </ul>
                      {!region.source.functions?.length && <p>함수 호출 연결 미확인</p>}
                    </details>
                    <details>
                      <summary>파일의 정적 import 의존 관계</summary>
                      {region.source.dependencies?.length ? (
                        <ul>
                          {region.source.dependencies.map((dep) => (
                            <li key={dep.path}>
                              <a href={github(data.revision!, dep.path)}>{dep.path}</a>
                              {dep.typeOnly ? " · 타입" : ""}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>확인된 저장소 import 없음</p>
                      )}
                    </details>
                  </>
                ) : (
                  <p>소스 연결 미확인</p>
                )}
                {region.links ? (
                  <>
                    <p>업무 {region.links.workId}</p>
                    {(["scenarioIds", "apiIds", "stateIds"] as const).map((key) => (
                      <p key={key}>
                        {{ scenarioIds: "시나리오", apiIds: "API", stateIds: "상태" }[key]} ·{" "}
                        {region.links?.[key].join(", ") || "미확인"}
                      </p>
                    ))}
                    <p>
                      <a href={github(data.revision, "docs/migration/verification-matrix.json")}>
                        검증 지도
                      </a>
                      {" · "}
                      <a href={github(data.revision, "docs/migration/api-map.json")}>
                        API 의존 근거
                      </a>
                      {" · "}
                      <a href={github(data.revision, "docs/migration/state-map.json")}>상태 지도</a>
                    </p>
                    {region.links.flowPath ? (
                      <a href={github(data.revision, region.links.flowPath)}>업무 흐름도</a>
                    ) : (
                      <p>업무 흐름도 미확인</p>
                    )}
                  </>
                ) : (
                  <p>업무 연결 미확인</p>
                )}
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
