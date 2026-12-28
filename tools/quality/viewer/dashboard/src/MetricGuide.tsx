import { useEvaluation } from "./Evaluation";
import { ThresholdRanges } from "./Diagnostics";
import React from "react";
import {
  defs,
  groups,
  kinds,
  kindLabel,
  metricKeys,
  support,
  type MetricKey,
  type Scope,
} from "./model";
import { Back, Formula, Icon, Section } from "./ui";
import { CycleProcedure } from "./Cycles";
export function MetricFormula({ k }: { k: MetricKey }) {
  const def = defs[k];
  const formula = (
    <>
      <div className="v1-formula">
        {def.formula.map((tex, i) => (
          <Formula key={i} tex={tex} />
        ))}
      </div>
      <div className="v1-formula-defs formula-defs" aria-label="수식 변수 설명">
        {def.variables.map(([tex, description]) => (
          <div className="formula-def" key={tex}>
            <span className="formula-def-symbol">
              <Formula tex={tex} block={false} />
            </span>
            <span className="formula-def-text">{description}</span>
          </div>
        ))}
      </div>
    </>
  );
  return k === "cycles" ? (
    <>
      <CycleProcedure />
      <details className="v1-cycle-definition">
        <summary>
          수학적 정의 <Icon name="down" />
        </summary>
        {formula}
      </details>
    </>
  ) : (
    formula
  );
}
const toolDisplay: Record<string, string> = {
  "dependency-cruiser + graph calculation": "dependency-cruiser · 그래프 계산",
  "source physical lines": "소스 코드 물리적 줄 수",
  "TypeScript AST control nesting": "TypeScript AST · 제어 구조 중첩",
  "TypeScript static calls": "TypeScript · 정적 함수 호출",
  "TypeScript static class references": "TypeScript · 정적 클래스 참조",
};
export function MetricReference({ k, tool }: { k: MetricKey; tool?: string }) {
  const c = defs[k];
  return (
    <div className="v1-reference">
      <h4>측정 정의 및 출처</h4>
      {tool && (
        <p className="v1-measure-tool">
          <b>측정 도구</b> · {toolDisplay[tool] || tool}
        </p>
      )}
      <p>{c.definition}</p>
      {c.links.map(([label, url]) => (
        <a key={url} href={url} target="_blank" rel="noreferrer">
          {label} ↗
        </a>
      ))}
    </div>
  );
}
export function Impact({ k }: { k: MetricKey }) {
  const { defs } = useEvaluation();
  const c = defs[k],
    neutral = c.target === undefined;
  return (
    <div className={"v1-impact" + (neutral ? " neutral" : "")}>
      <h4>{neutral ? "해석 및 잠재 영향" : "품질 저하 시 영향"}</h4>
      <p>{c.impact}</p>
    </div>
  );
}
export function Policy({ k }: { k: MetricKey }) {
  const { defs, target } = useEvaluation();
  const c = defs[k];
  return (
    <Section title="품질 판정 기준">
      <div className="v1-policy">
        <b>{c.target === undefined ? target(k) : "권장 목표 " + target(k)}</b>
        <span>{c.policy}</span>
      </div>
      <ThresholdRanges k={k} />
      <div className="v1-reference v1-threshold-reference">
        <h4>목표치 근거 및 출처</h4>
        <p>{c.threshold}</p>
        {c.thresholdLinks.map(([label, url]) => (
          <a key={url} href={url} rel="noreferrer" target="_blank">
            {label} ↗
          </a>
        ))}
      </div>
    </Section>
  );
}
function Definition({ k }: { k: MetricKey }) {
  const c = defs[k];
  return (
    <>
      <div className="matrix-ref-scope">
        제공 범위{" "}
        {kinds
          .filter((t) => support[t].includes(k))
          .map((t) => (
            <span key={t}>{kindLabel[t]}</span>
          ))}
      </div>
      <Section title="지표 개념">
        <p>{c.meaning}</p>
        <Impact k={k} />
      </Section>
      <Section title={k === "cycles" ? "측정 방식" : "계산 공식"}>
        <MetricFormula k={k} />
        <MetricReference k={k} />
      </Section>
      <Policy k={k} />
    </>
  );
}
export function Matrix({
  kind,
  onBack,
  onInfo,
}: {
  kind: Scope["kind"];
  onBack: () => void;
  onInfo: (k: MetricKey) => void;
}) {
  return (
    <div className="v1-fullpage">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>범위별 제공 지표</h1>
        <p>현재 선택 범위가 강조됩니다. 지표는 선택 범위에 맞게 자동으로 바뀝니다.</p>
      </header>
      <main className="v1-page-content">
        <div className="v1-matrix-legend">
          <span className="good">✓ 제공</span> <span>— 지원하지 않음</span>
          <span>지원하더라도 데이터가 없으면 미측정 표시</span>
        </div>
        <table className="v1-matrix">
          <thead>
            <tr>
              <th>
                전체 제공 지표{" "}
                <strong>
                  총 {metricKeys.length}
                  <small>개</small>
                </strong>
              </th>
              {kinds.map((t) => (
                <th className={kind === t ? "active-column" : ""} key={t}>
                  {kindLabel[t]}
                  <strong>
                    {support[t].length}
                    <small>개</small>
                  </strong>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <React.Fragment key={g.name}>
                <tr className="v1-matrix-group">
                  <td colSpan={6}>{g.name}</td>
                </tr>
                {g.keys.map((k) => (
                  <tr key={k}>
                    <td>
                      {defs[k].label}
                      <button
                        className="v1-info"
                        data-info-metric={k}
                        aria-label={defs[k].label + " 지표 설명"}
                        onClick={() => onInfo(k)}
                      >
                        <Icon name="info" />
                      </button>
                      {k === "coverage" && <small>라인 · 구문 · 함수 · 분기</small>}
                    </td>
                    {kinds.map((t) => (
                      <td key={t} className={kind === t ? "active-column" : ""}>
                        {support[t].includes(k) ? <span className="good">✓</span> : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </main>
    </div>
  );
}
export function Reference({ k, onBack }: { k: MetricKey; onBack: () => void }) {
  return (
    <div className="v1-fullpage">
      <header className="v1-page-header">
        <Back onClick={onBack} />
        <h1>{defs[k].label}</h1>
        <p>지표 설명 및 기준</p>
      </header>
      <main className="v1-page-content">
        <Definition k={k} />
      </main>
    </div>
  );
}
