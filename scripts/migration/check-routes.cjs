/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const fs = require("node:fs");
const path = require("node:path");
/* eslint-enable @typescript-eslint/no-require-imports */

const expectedBusinesses = [
  ...Object.entries({ A: 9, B: 8, C: 5, D: 7, E: 4, F: 2 }).flatMap(([letter, count]) =>
    Array.from({ length: count }, (_, i) => letter + String(i + 1).padStart(2, "0")),
  ),
];

function collectRoutes(root) {
  const result = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = dir + "/" + entry.name;
      if (entry.isDirectory()) walk(file);
      else if (entry.isFile() && entry.name === "page.tsx") result.push(file);
    }
  }
  walk("app");
  return result.sort();
}

function routeUrl(file) {
  return (
    "/" +
    file
      .split("/")
      .slice(1, -1)
      .filter((part) => !part.startsWith("("))
      .join("/")
  );
}

function validate(root, matrix) {
  const errors = [];
  function unique(items, label, field = "id") {
    const seen = new Set();
    for (const item of items) {
      const value = item[field];
      if (!value || seen.has(value)) errors.push(label + " duplicate or empty: " + value);
      seen.add(value);
    }
    return seen;
  }
  const businessIds = unique(matrix.businesses, "business");
  const scenarioIds = unique(matrix.scenarios, "scenario");
  unique(matrix.routes, "route");
  unique(matrix.adminMenus, "menu", "key");
  const files = unique(matrix.routes, "route file", "file");
  unique(matrix.routes, "URL", "url");
  const actual = new Set(collectRoutes(root));
  for (const file of actual) if (!files.has(file)) errors.push("missing route: " + file);
  for (const file of files) if (!actual.has(file)) errors.push("unknown route: " + file);
  for (const id of expectedBusinesses)
    if (!businessIds.has(id)) errors.push("missing business: " + id);
  for (const id of businessIds)
    if (!expectedBusinesses.includes(id)) errors.push("unknown business: " + id);
  const scenarios = new Map(matrix.scenarios.map((s) => [s.id, s]));
  const covered = new Set();
  function checkSources(refs, label) {
    if (!Array.isArray(refs) || !refs.length) errors.push("missing sources: " + label);
    for (const file of refs ?? []) {
      const resolved = path.resolve(root, file);
      if (
        !resolved.startsWith(path.resolve(root) + path.sep) ||
        !fs.existsSync(resolved) ||
        !fs.statSync(resolved).isFile()
      )
        errors.push("invalid source: " + label + " " + file);
    }
  }
  for (const s of matrix.scenarios) {
    if (!businessIds.has(s.businessId)) errors.push("unknown scenario business: " + s.id);
    if (
      !s.role ||
      !s.expected ||
      !s.initialState ||
      !s.input ||
      !["unit", "integration", "browser"].includes(s.level) ||
      !["PASS", "FAIL", "NOT RUN", "N/A"].includes(s.status)
    )
      errors.push("invalid scenario: " + s.id);
    if (s.status === "NOT RUN" && (!s.reason || !s.resumeWhen))
      errors.push("missing resume reason: " + s.id);
    if (s.status === "N/A" && !s.reason) errors.push("missing N/A reason: " + s.id);
    if (
      ["PASS", "FAIL"].includes(s.status) &&
      (!/^[a-f0-9]{40}$/.test(s.commit ?? "") ||
        !Array.isArray(s.evidence) ||
        !s.evidence.length ||
        s.evidence.some((e) => typeof e !== "string" || !e.trim()))
    )
      errors.push("missing execution evidence: " + s.id);
  }
  for (const b of matrix.businesses) {
    checkSources(b.sourceRefs, b.id);
    for (const id of b.scenarioIds) {
      if (!scenarioIds.has(id) || scenarios.get(id)?.businessId !== b.id)
        errors.push("invalid business scenario: " + b.id + " " + id);
    }
  }
  for (const r of matrix.routes) {
    if (r.url !== routeUrl(r.file)) errors.push("wrong URL: " + r.file);
    checkSources(r.sourceRefs, r.id);
    if (!r.businessIds.length || !r.scenarioIds.length) errors.push("empty mapping: " + r.id);
    for (const id of r.businessIds) {
      covered.add(id);
      if (!businessIds.has(id)) errors.push("unknown route business: " + r.id + " " + id);
      if (!r.scenarioIds.some((s) => scenarios.get(s)?.businessId === id))
        errors.push("missing route scenario: " + r.id + " " + id);
    }
    for (const id of r.scenarioIds) {
      if (!scenarioIds.has(id) || !r.businessIds.includes(scenarios.get(id)?.businessId))
        errors.push("invalid route scenario: " + r.id + " " + id);
    }
    if (actual.has(r.file)) {
      const source = fs.readFileSync(path.join(root, r.file), "utf8");
      const redirect = source.match(/redirect\("([^"]+)"\)/)?.[1] ?? null;
      if (redirect !== r.redirect) errors.push("redirect mismatch: " + r.file);
    }
  }
  for (const id of businessIds) if (!covered.has(id)) errors.push("business without route: " + id);
  for (const menu of matrix.adminMenus) {
    checkSources(menu.sourceRefs, menu.key);
    if (!scenarios.has(menu.scenarioId)) errors.push("unknown menu scenario: " + menu.key);
    for (const id of menu.businessIds)
      if (!businessIds.has(id)) errors.push("unknown menu business: " + menu.key);
  }
  const adminMenuPath = path.join(root, "src/_pages/admin/dashboard/model/adminMenu.ts");
  const adminSource = fs.existsSync(adminMenuPath) ? fs.readFileSync(adminMenuPath, "utf8") : "";
  const navigation = adminSource.match(
    /export const navigationItems\s*:[\s\S]*?=\s*\[([\s\S]*?)\n\];/,
  )?.[1];
  const menuKeys = [...(navigation ?? "").matchAll(/key:\s*"([^"]+)"/g)].map((m) => m[1]);
  if (!navigation || !menuKeys.length) errors.push("missing admin menu definition");
  const actualMenus = new Set(menuKeys);
  if (actualMenus.size !== menuKeys.length) errors.push("duplicate admin menu definition");
  const listedMenus = new Set(matrix.adminMenus.map((m) => m.key));
  for (const key of actualMenus)
    if (!listedMenus.has(key)) errors.push("missing admin menu: " + key);
  for (const key of listedMenus)
    if (!actualMenus.has(key)) errors.push("unknown admin menu: " + key);
  return errors;
}

if (require.main === module) {
  const root = path.resolve(__dirname, "../..");
  const matrix = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/verification-matrix.json"), "utf8"),
  );
  const errors = validate(root, matrix);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(
      "Validated " +
        matrix.routes.length +
        " routes, " +
        matrix.businesses.length +
        " businesses, " +
        matrix.scenarios.length +
        " scenarios.",
    );
  }
}

module.exports = { collectRoutes, routeUrl, validate };
