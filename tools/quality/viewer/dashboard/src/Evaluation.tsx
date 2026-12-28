import { createContext, useContext, useMemo, useState } from "react";
import {
  defs as currentDefs,
  deltaTone,
  metricKeys,
  status,
  target,
  type Def,
  type HistoryReport,
  type MetricKey,
  type Point,
  type Summary,
} from "./model";

type Analysis = Summary["analysis"];
type EvaluationDef = Def & { unknown?: boolean };

type Rule = Pick<Def, "target" | "warn" | "direction">;

function validRule(rule: Rule | undefined): rule is Rule {
  if (!rule || typeof rule !== "object" || Array.isArray(rule)) return false;
  const { target, warn, direction } = rule;
  if (target === undefined) return warn === undefined && direction === undefined;
  if (!Number.isFinite(target) || (direction !== "high" && direction !== "low")) return false;
  return validBand(target, warn, direction);
}
function validBand(target: number, warn: number | undefined, direction: "high" | "low") {
  return (
    warn === undefined ||
    (Number.isFinite(warn) && (direction === "high" ? warn <= target : warn >= target))
  );
}
function recordedDef(base: Def, rule: Rule | undefined): EvaluationDef {
  if (!validRule(rule))
    return {
      ...base,
      target: undefined,
      warn: undefined,
      direction: undefined,
      unknown: true,
      policy: "당시 기준 미확인",
      threshold:
        "측정 당시의 판정 기준을 확인할 수 없습니다. 현재 목표를 선택하면 현재 기준으로 평가합니다.",
      thresholdLinks: [],
    };
  const { target, warn, direction } = rule;
  if (base.target === target && base.warn === warn && base.direction === direction) return base;
  // Never mix yesterday's target with today's warning band or rationale.
  return {
    ...base,
    target,
    warn,
    direction,
    policy: "측정 당시 정책",
    threshold: "이 보고서에 기록된 판정 기준입니다. 현재 목표와 다를 수 있습니다.",
    thresholdLinks: [],
  };
}

// Missing policy data is distinct from a recorded decision to set no target.
// Verification fixtures predating target capture use their bundled definitions.
export function definitionFor(
  analysis: Analysis | undefined,
  key: MetricKey,
  current: boolean,
): EvaluationDef {
  const base = currentDefs[key];
  if (current || !analysis || (analysis.mode === "verification" && !analysis.policy)) return base;
  return recordedDef(base, analysis.policy?.targets?.[key]);
}

export function evaluate(analysis: Analysis | undefined, current: boolean) {
  const defs = Object.fromEntries(
    metricKeys.map((k) => [k, definitionFor(analysis, k, current)]),
  ) as Record<MetricKey, EvaluationDef>;
  return {
    current,
    defs,
    status: (m: Point | undefined, k: MetricKey) => status(m, k, defs[k]),
    target: (k: MetricKey) => (defs[k].unknown ? "당시 기준 미확인" : target(k, defs[k])),
    deltaTone: (k: MetricKey, delta: number | null) => deltaTone(k, delta, defs[k]),
  };
}

export const EvaluationContext = createContext(evaluate(undefined, false));
export function useEvaluationMode(report: HistoryReport) {
  const [current, setCurrent] = useState(false);
  const analysis = report.snapshot.analysis;
  const evaluation = useMemo(() => evaluate(analysis, current), [analysis, current]);
  return { evaluation, setCurrent };
}
export function useEvaluation(report?: HistoryReport) {
  const active = useContext(EvaluationContext);
  const analysis = report?.snapshot.analysis;
  return useMemo(
    () => (analysis ? evaluate(analysis, active.current) : active),
    [active, analysis],
  );
}
export function EvaluationToggle({ setCurrent }: { setCurrent: (on: boolean) => void }) {
  const { current } = useEvaluation();
  return (
    <div className="segment evaluation-toggle" role="group" aria-label="품질 판정 기준 선택">
      <button
        type="button"
        className={current ? "" : "active"}
        aria-pressed={!current}
        onClick={() => setCurrent(false)}
      >
        측정 당시 기준
      </button>
      <button
        type="button"
        className={current ? "active" : ""}
        aria-pressed={current}
        onClick={() => setCurrent(true)}
      >
        현재 목표로 보기
      </button>
    </div>
  );
}
