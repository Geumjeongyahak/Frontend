import type { MetricKey, Provider, Summary } from "./model";
type Analysis = Summary["analysis"];
export type Targets = Partial<
  Record<MetricKey, { target?: number; warn?: number; direction?: "low" | "high" }>
>;
export type Policy = {
  id: string;
  targets: Targets;
  formulas: Partial<Record<MetricKey, string>>;
  configs?: Record<string, string>;
};
export function toolVersions(input: unknown) {
  const versions: Record<string, string> = {};
  if (!input || typeof input !== "object") return versions;
  const raw = input as Record<string, unknown>;
  if (typeof raw.node === "string") versions.node = raw.node;
  for (const scope of ["dependencies", "service", "analyzer"]) {
    const entries = raw[scope];
    if (!entries || typeof entries !== "object") continue;
    for (const [key, item] of Object.entries(entries)) {
      const v = scope === "dependencies" ? item?.version : item;
      if (typeof v === "string" && v) versions[scope + "." + key] = v;
    }
  }
  return versions;
}
function dependencies(key: MetricKey, p: Provider) {
  switch (key) {
    case "lint":
    case "lintWarnings":
      return ["service.eslint", "service.eslint-config-next"];
    case "typeErrors":
      return ["service.typescript"];
    case "coverage":
      return ["service.vitest", "service.@vitest/coverage-" + p];
    case "cc":
    case "ccMax":
      return ["analyzer.eslint", "analyzer.typescript-eslint"];
    case "cog":
    case "cogMax":
      return ["analyzer.eslint", "analyzer.typescript-eslint", "analyzer.eslint-plugin-sonarjs"];
    case "unused":
      return ["analyzer.knip"];
    case "dup":
      return [];
    case "cycles":
    case "fanin":
    case "fanout":
    case "avgFanout":
    case "density":
    case "modularity":
    case "coupling":
    case "instability":
      return ["analyzer.dependency-cruiser"];
    default:
      return ["analyzer.typescript"];
  }
}
const cache = new WeakMap<Analysis, ReturnType<typeof toolVersions>>();
function signature(a: Analysis, key: MetricKey, p: Provider) {
  let versions = cache.get(a);
  if (!versions) {
    versions = toolVersions(a.versions);
    cache.set(a, versions);
  }
  const legacy = Object.keys(versions).some((k) => k.startsWith("dependencies."));
  const required = dependencies(key, p).filter(
    (k) => !legacy || k !== "service.eslint-config-next",
  );
  const values = required.map(
    (name) => versions[name] ?? versions["dependencies." + name.split(".").slice(1).join(".")],
  );
  if (!legacy) values.push(versions.node);
  if (key === "dup") values.push(a.sonarVersion ?? "");
  if (values.some((v) => !v) || !a.measurementPolicy || !a.scope) return null;
  return JSON.stringify([
    a.scope,
    a.measurementPolicy,
    a.policy?.formulas[key] ?? "1",
    a.policy?.configs?.[key] ?? "1",
    ...values,
  ]);
}
export function incompatible(a: Analysis, b: Analysis, k: MetricKey, p: Provider) {
  const left = signature(a, k, p),
    right = signature(b, k, p);
  if (!left || !right) return "검사 도구 버전 또는 측정 조건 미확인";
  return left === right ? "" : "분석 도구 또는 측정 범위 변경";
}
