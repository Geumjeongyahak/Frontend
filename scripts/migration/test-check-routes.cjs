/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { validate, routeUrl } = require("./check-routes.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */

const root = path.resolve(__dirname, "../..");
const matrix = JSON.parse(
  fs.readFileSync(path.join(root, "docs/migration/verification-matrix.json"), "utf8"),
);

test("the recorded routes and businesses match the checkout", () => {
  assert.deepEqual(validate(root, matrix), []);
});

test("route groups are omitted and dynamic segments are retained", () => {
  assert.equal(routeUrl("app/(public)/info/events/[postId]/page.tsx"), "/info/events/[postId]");
  assert.equal(routeUrl("app/(public)/page.tsx"), "/");
});

test("missing and invented routes are rejected", () => {
  const copy = structuredClone(matrix);
  copy.routes.shift();
  copy.routes[0].file = "app/missing/page.tsx";
  const errors = validate(root, copy).join("\n");
  assert.match(errors, /missing route:/);
  assert.match(errors, /unknown route:/);
});

test("duplicate IDs and missing businesses are rejected", () => {
  const copy = structuredClone(matrix);
  copy.scenarios.push(copy.scenarios[0]);
  copy.routes[1].id = copy.routes[0].id;
  copy.businesses = copy.businesses.filter((b) => b.id !== "F01");
  const errors = validate(root, copy).join("\n");
  assert.match(errors, /scenario duplicate/);
  assert.match(errors, /route duplicate/);
  assert.match(errors, /missing business: F01/);
});

test("broken source links, scenarios and redirects are rejected", () => {
  const copy = structuredClone(matrix);
  copy.routes[0].sourceRefs.push("../outside.ts");
  copy.routes[0].scenarioIds.push("missing");
  copy.routes.find((r) => r.redirect).redirect = "/wrong";
  const errors = validate(root, copy).join("\n");
  assert.match(errors, /invalid source:/);
  assert.match(errors, /invalid route scenario:/);
  assert.match(errors, /redirect mismatch:/);
});

test("results require execution evidence and exclusions require a reason", () => {
  const copy = structuredClone(matrix);
  copy.scenarios[0].status = "PASS";
  copy.scenarios[1].status = "FAIL";
  delete copy.scenarios[0].commit;
  delete copy.scenarios[1].evidence;
  copy.scenarios[2].status = "N/A";
  delete copy.scenarios[2].reason;
  const errors = validate(root, copy).join("\n");
  for (const s of copy.scenarios.slice(0, 2)) {
    assert.ok(errors.split("\n").includes("missing execution evidence: " + s.id));
  }
  assert.match(errors, /missing N\/A reason/);
  for (const s of copy.scenarios.slice(0, 2)) {
    s.commit = matrix.baseline;
    s.evidence = ["test-results/example.log"];
  }
  copy.scenarios[2].reason = "해당 역할에 적용되지 않음";
  assert.deepEqual(validate(root, copy), []);
});

test("missing administrator menus are rejected", () => {
  const copy = structuredClone(matrix);
  copy.adminMenus.pop();
  assert.match(validate(root, copy).join("\n"), /missing admin menu:/);
});

test("invented administrator menus are rejected", () => {
  const copy = structuredClone(matrix);
  copy.adminMenus.push({ ...copy.adminMenus[0], key: "invented" });
  assert.match(validate(root, copy).join("\n"), /unknown admin menu: invented/);
});
