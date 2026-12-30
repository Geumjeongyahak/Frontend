/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validate } = require("./check-map.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */
const matrix = { baseline: "base", businesses: [{ id: "A01" }] };
function check(fields) {
  const item = {
    targets: ["src/_pages/public/home"],
    legacy: ["old.ts"],
    actual: [],
    decisions: [],
    status: "planned",
    ...fields,
  };
  return validate(
    { baseline: "base", businesses: { A01: item } },
    matrix,
    new Set(["old.ts"]),
    new Set(["src/_pages/public/home/index.ts"]),
  );
}
test("planned destinations do not require files", () => assert.deepEqual(check({}), []));
test("old paths must belong to the original tree", () =>
  assert.match(check({ legacy: ["gone.ts"] }).join(), /missing original/));
test("a migration needs tracked implementation and decision evidence", () => {
  assert.match(check({ status: "migrated" }).join(), /incomplete migration/);
  assert.match(
    check({ status: "in_progress", actual: ["src/_pages/public/home/wrong.ts"] }).join(),
    /invalid implementation/,
  );
  assert.deepEqual(
    check({
      status: "migrated",
      actual: ["src/_pages/public/home/index.ts"],
      decisions: [{ task: "P9-01", reason: "홈 화면 전용" }],
    }),
    [],
  );
});
