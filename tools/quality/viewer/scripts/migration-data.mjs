import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { readPhaseEvidence } from "./phase-evidence.mjs";
import { readInspector } from "./inspector-data.mjs";

// Only publish the fields needed by this view. Never embed the source JSON.
const statuses = new Set(["NOT RUN", "FAIL", "PASS", "N/A"]);
const sha = (v) => (typeof v === "string" && /^[a-f0-9]{40}$/i.test(v) ? v : null);
const id = (v) => (typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(v) ? v : "");
const label = (v) =>
  typeof v === "string" &&
  v.length <= 500 &&
  !/[\r\n<>]|\d{6}[- ]?\d{7}|01[016789][- ]?\d{3,4}[- ]?\d{4}|https?:|(?:token|password|secret|authorization)\s*[:=]|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(
    v,
  )
    ? v
    : "";
const source = (v) =>
  typeof v === "string" &&
  /^(?:app|components|api|hooks|lib|utils|types|pwa|config|styles|src)\/[\w().\/[\]-]+\.(?:tsx?|jsx?)$/.test(
    v,
  ) &&
  !v.split("/").includes("..")
    ? v
    : "";
const evidencePath = (v) =>
  typeof v === "string" &&
  /^(?:docs\/migration|tools\/quality|tests)\/[A-Za-z0-9_./-]+\.(?:md|json|txt|xml|html|png|log)$/.test(
    v,
  ) &&
  !v.split("/").includes("..")
    ? v
    : "";
const list = (v) => (Array.isArray(v) ? v : []);
const unique = (v) => [...new Set(v.filter(Boolean))];
const route = (v) =>
  typeof v === "string" && /^\/[\w/()[\]@.-]*$/.test(v) && !v.includes("..") ? v : "";

const target = (v) =>
  typeof v === "string" &&
  /^src\/(?:_app|_pages|widgets|features|entities|shared)\/[A-Za-z0-9_/-]+$/.test(v) &&
  !v.includes("//")
    ? v
    : "";
const approvedEntityCrossReferences = new Set([
  "src/entities/content/channel/@x/content/post.ts",
  "src/entities/organization/classroom/@x/organization/user.ts",
  "src/entities/learning/subject/@x/organization/user.ts",
]);
const actual = (v) =>
  approvedEntityCrossReferences.has(v) || (source(v) && target(v.slice(0, v.lastIndexOf("/"))))
    ? v
    : "";

export function sanitizeStructure(map) {
  if (
    map?.schemaVersion !== 1 ||
    !map.businesses ||
    typeof map.businesses !== "object" ||
    Array.isArray(map.businesses)
  )
    return { available: false, businesses: [] };
  return {
    available: true,
    businesses: Object.entries(map.businesses)
      .filter(([key, item]) => id(key) && item && typeof item === "object")
      .map(([key, item]) => ({
        id: key,
        status: ["planned", "in_progress", "migrated"].includes(item.status)
          ? item.status
          : "unknown",
        legacy: unique(list(item.legacy).map(source)),
        targets: unique(list(item.targets).map(target)),
        actual: unique(list(item.actual).map(actual)),
      })),
  };
}

export function sanitizeMigrationData(matrix, progress, buildCommit, map = null) {
  const base = {
    buildCommit: sha(buildCommit),
    baseline: sha(matrix?.baseline),
    inventoryCommit: sha(matrix?.inventoryCommit),
    pr: null,
    lastMerged: null,
    structure: sanitizeStructure(map),
  };
  const merged = list(progress?.completed)
    .filter((x) => Number.isSafeInteger(x?.pr) && x.pr > 0 && sha(x.mergeCommit))
    .at(-1);
  if (merged) base.lastMerged = { pr: merged.pr, commit: sha(merged.mergeCommit) };
  if (Number.isSafeInteger(progress?.pr) && progress.pr > 0) base.pr = progress.pr;
  if (
    matrix?.schemaVersion !== 1 ||
    !Array.isArray(matrix.businesses) ||
    !Array.isArray(matrix.routes) ||
    !Array.isArray(matrix.scenarios)
  )
    return { ...base, available: false, businesses: [], routes: [], scenarios: [] };
  return {
    ...base,
    available: true,
    businesses: matrix.businesses
      .filter((b) => id(b?.id))
      .map((b) => ({
        id: id(b.id),
        name: label(b.name),
        role: label(b.role),
        sources: unique(list(b.sourceRefs).map(source)),
      })),
    routes: matrix.routes
      .filter((r) => id(r?.id) && route(r.url))
      .map((r) => ({
        id: id(r.id),
        url: route(r.url),
        file: source(r.file),
        businessIds: unique(list(r.businessIds).map(id)),
        scenarioIds: unique(list(r.scenarioIds).map(id)),
      })),
    scenarios: matrix.scenarios
      .filter((s) => id(s?.id) && id(s.businessId))
      .map((s) => {
        const paths = unique(list(s.evidence).map(evidencePath));
        const commit = sha(s.commit);
        const missing =
          (["PASS", "FAIL"].includes(s.status) && (!commit || !paths.length)) ||
          (s.status === "N/A" && !label(s.reason));
        return {
          id: id(s.id),
          businessId: id(s.businessId),
          role: label(s.role),
          level: label(s.level),
          expected: label(s.expected),
          status: !missing && statuses.has(s.status) ? s.status : "NOT RUN",
          reason: missing ? "실행 근거 또는 적용 제외 사유가 누락되었습니다." : label(s.reason),
          resumeWhen: label(s.resumeWhen),
          evidence: commit && paths.length ? { commit, paths } : null,
        };
      }),
  };
}

export function readMigrationData(root, buildCommit) {
  const read = (name) => {
    try {
      return JSON.parse(readFileSync(resolve(root, "docs/migration", name), "utf8"));
    } catch {
      return null;
    }
  };
  return {
    ...sanitizeMigrationData(
      read("verification-matrix.json"),
      read("progress.json"),
      buildCommit,
      read("migration-map.json"),
    ),
    phaseEvidence: readPhaseEvidence(root),
    inspector: readInspector(root, buildCommit),
  };
}
