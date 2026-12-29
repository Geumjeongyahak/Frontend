/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {
  generate,
  validateMaps,
  expectedIds,
  catalog,
  callsites,
  select,
} = require("./check-apis.cjs");
/* eslint-enable @typescript-eslint/no-require-imports */

const root = process.cwd();
const expected = generate(root);
const actual = JSON.parse(fs.readFileSync(path.join(root, "docs/migration/api-map.json"), "utf8"));
const states = JSON.parse(
  fs.readFileSync(path.join(root, "docs/migration/state-map.json"), "utf8"),
);

test("all business API and state references match the source", () => {
  assert.equal(expectedIds.length, 35);
  assert.deepEqual(validateMaps(root, actual, states, expected), []);
});

test("missing API endpoints and state records are detected", () => {
  const broken = structuredClone(actual);
  delete broken.modules.auth.functions.login;
  const missing = structuredClone(states);
  delete missing.businesses.B07;
  const errors = validateMaps(root, broken, missing, expected);
  assert.ok(errors.includes("API map differs from source"));
  assert.ok(errors.includes("Missing state evidence: B07"));
});

test("missing source evidence and unknown business IDs are detected", () => {
  const broken = structuredClone(states);
  broken.businesses.A01.refs.push("missing-source.ts");
  broken.businesses.Z99 = broken.businesses.A01;
  const errors = validateMaps(root, actual, broken, expected);
  assert.ok(errors.includes("Missing reference: missing-source.ts"));
  assert.ok(errors.includes("Unknown state: Z99"));
});

test("legacy and FSD API calls retain their module identity through explicit exports", (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fsd-api-map-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const files = {
    "api/lesson/lesson.api.ts": "export function getLesson() { return authClient.get('/legacy'); }",
    "src/entities/learning/lesson/api/lesson.api.ts":
      "export function getLesson() { return authClient.get('/entity'); }",
    "src/features/lesson/api/lesson.api.ts":
      "export function getLesson() { return authClient.get('/feature'); }",
    "src/entities/learning/lesson/index.ts":
      "export { getLesson as loadLesson } from './api/lesson.api'; export type { getLesson as TypeOnly } from './api/lesson.api';",
    "src/entities/learning/lesson/public.ts":
      "import { loadLesson as local } from './index'; export { local as fetchLesson };",
    "src/_pages/home/ui/Page.ts":
      "import { fetchLesson as load } from '@fsd/entities/learning/lesson/public'; import { getLesson as feature } from '@fsd/features/lesson/api/lesson.api'; import type { TypeOnly } from '@fsd/entities/learning/lesson'; load(); feature(); type T = typeof TypeOnly;",
    "app/page.ts": "import { getLesson as old } from '@/api/lesson/lesson.api'; old();",
  };
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
    fs.writeFileSync(path.join(fixture, file), content);
  }
  const modules = catalog(fixture);
  const entity = "src/entities/learning/lesson/api/lesson.api.ts";
  const feature = "src/features/lesson/api/lesson.api.ts";
  assert.equal(Object.keys(modules).length, 3);
  const calls = callsites(fixture, modules);
  assert.equal(calls["lesson.getLesson"][0].file, "app/page.ts");
  assert.equal(calls[entity + ".getLesson"][0].file, "src/_pages/home/ui/Page.ts");
  assert.equal(calls[feature + ".getLesson"][0].file, "src/_pages/home/ui/Page.ts");
  assert.equal(Object.values(calls).flat().length, 3);
  const selection = select({
    ...expected.modules,
    [entity]: modules[entity],
    [feature]: modules[feature],
  });
  assert.deepEqual(
    selection.B01.filter(
      (item) => item.module === "lesson" || item.module === entity || item.module === feature,
    ),
    [
      {
        module: "lesson",
        functions: Object.keys(expected.modules.lesson.functions).filter((name) =>
          /get/i.test(name),
        ),
      },
      { module: entity, functions: ["getLesson"] },
      { module: feature, functions: ["getLesson"] },
    ],
  );
});

test("type-only re-exports and circular exports do not produce runtime API calls", (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fsd-api-types-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const files = {
    "src/entities/lesson/api/lesson.api.ts":
      "export function getLesson() { return authClient.get('/lesson'); }",
    "src/entities/lesson/index.ts":
      "export type { getLesson as OnlyType } from './api/lesson.api'; export { loop } from './loop';",
    "src/entities/lesson/loop.ts": "export { loop } from './index';",
    // Deliberately invalid value uses test that type-only and circular exports are ignored.
    "src/_pages/home/page.ts":
      "import { OnlyType, loop } from '@fsd/entities/lesson'; OnlyType(); loop();",
  };
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
    fs.writeFileSync(path.join(fixture, file), content);
  }
  assert.deepEqual(callsites(fixture, catalog(fixture)), {});
});
