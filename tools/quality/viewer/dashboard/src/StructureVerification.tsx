import { useState } from "react";
import type { MigrationData } from "./migration-types";

const labels = {
  planned: "미착수",
  in_progress: "이관 중",
  migrated: "이관 완료",
  unknown: "미확인",
};

export function StructureVerification({ data }: { data: MigrationData }) {
  const [business, setBusiness] = useState("");
  const names = new Map(data.businesses.map((item) => [item.id, item.name]));
  const items = data.structure.businesses.filter((item) => !business || item.id === business);
  return (
    <section aria-labelledby="migration-structure">
      <h2 id="migration-structure">구조 이관 현황</h2>
      {!data.structure.available ? (
        <p role="status">이관 지도가 없거나 형식을 확인할 수 없습니다.</p>
      ) : (
        <>
          <p>
            업무별 대표 원본, 예정 모듈과 기록된 실제 파일을 확인합니다. 경로는 텍스트로 표시합니다.
          </p>
          <label>
            구조 업무
            <select value={business} onChange={(event) => setBusiness(event.target.value)}>
              <option value="">전체 업무</option>
              {data.structure.businesses.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.id} · {names.get(item.id) || "이름 미기록"}
                </option>
              ))}
            </select>
          </label>
          <p role="status">{items.length}개 업무</p>
          <div className="migration-list">
            {items.map((item) => (
              <details key={item.id}>
                <summary>
                  <strong>{item.id}</strong> · {names.get(item.id) || "이름 미기록"} ·{" "}
                  {labels[item.status]}
                </summary>
                <dl>
                  {(
                    [
                      ["원본 경로", item.legacy],
                      ["예정 모듈", item.targets],
                      ["실제 파일", item.actual],
                    ] as const
                  ).map(([label, paths]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>
                        {paths.length
                          ? paths.map((path) => <code key={path}>{path}</code>)
                          : "미기록"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
