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
  const email = broken.modules["src/features/auth/auth-by-email/api/auth.api.ts"];
  assert.ok(email.functions.login);
  delete email.functions.login;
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
    "api/lesson/lesson.api.ts":
      "export function getLesson() { return authClient.get('/legacy'); } export function saveLesson() { return authClient.post('/legacy'); }",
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
  assert.ok(modules.lesson.functions.saveLesson);
  const selection = select({
    ...modules,
    ...Object.fromEntries(Object.entries(expected.modules).filter(([key]) => !(key in modules))),
  });
  assert.deepEqual(
    selection.B01.filter(
      (item) => item.module === "lesson" || item.module === entity || item.module === feature,
    ),
    [
      {
        module: "lesson",
        functions: ["getLesson"],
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

test("session refresh remains mapped to authentication through the legacy adapter", (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fsd-session-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const session = "src/entities/organization/user/api/session.api.ts";
  const files = {
    [session]:
      "export function refreshSession(body) { return publicClient.post('/api/v1/auth/refresh', body); }",
    "src/entities/organization/user/index.ts":
      "export { refreshSession } from './api/session.api';",
    "api/auth/auth.api.ts":
      "import { refreshSession } from '@fsd/entities/organization/user'; export function refreshToken(body) {return refreshSession(body);}",
    "app/page.tsx":
      "import { refreshSession } from '@fsd/entities/organization/user';\nif (enabled &&\n  ready) refreshSession(body);",
  };
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
    fs.writeFileSync(path.join(fixture, file), content);
  }
  const modules = catalog(fixture);
  const calls = callsites(fixture, modules);
  fs.writeFileSync(
    path.join(fixture, "app/page.tsx"),
    files["app/page.tsx"].replaceAll("\n", "\r\n"),
  );
  assert.deepEqual(callsites(fixture, modules), calls);
  assert.ok(
    calls[session + ".refreshSession"].some((entry) => entry.file === "api/auth/auth.api.ts"),
  );
  assert.ok(
    select({ ...expected.modules, [session]: modules[session] }).A02.some(
      (item) => item.module === session && item.functions.includes("refreshSession"),
    ),
  );
});

test("callsite order does not depend on filesystem enumeration", (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fsd-order-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  fs.mkdirSync(path.join(fixture, "api"), { recursive: true });
  fs.mkdirSync(path.join(fixture, "components"), { recursive: true });
  fs.writeFileSync(
    path.join(fixture, "api/session.api.ts"),
    "export function load() { return publicClient.get('/me'); }",
  );
  for (const file of ["Z.ts", "a.ts"]) {
    fs.writeFileSync(
      path.join(fixture, "components", file),
      "import { load } from '@/api/session.api'; load();",
    );
  }
  const modules = catalog(fixture);
  const first = callsites(fixture, modules);
  assert.equal(first["session.load"].length, 2);
  const read = fs.readdirSync;
  t.mock.method(fs, "readdirSync", (...args) => read(...args).reverse());
  assert.deepEqual(callsites(fixture, modules), first);
});

test("React Query API references retain identity without duplicating calls inside callbacks", (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fsd-api-reference-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const api = "src/entities/lesson/api/lesson.api.ts";
  const files = {
    [api]: "export function load() { return authClient.get('/lesson'); }",
    "src/entities/lesson/index.ts": "export { load as fetchLesson } from './api/lesson.api';",
    "src/_pages/home/page.ts": [
      "import { fetchLesson as load } from '@fsd/entities/lesson';",
      "import type { fetchLesson as TypeOnly } from '@fsd/entities/lesson';",
      "import { useQuery as query, useMutation } from '@tanstack/react-query';",
      "import { useQuery } from 'another-library';",
      "query({ queryFn: load });",
      "function save() { setOther(); useMutation({ mutationFn: load, onSuccess: () => setSaved() }); }",
      "query({ queryFn: () => load() });",
      "useQuery({ queryFn: load });",
      "other({ queryFn: load });",
      "type T = typeof TypeOnly;",
    ].join("\n"),
  };
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
    fs.writeFileSync(path.join(fixture, file), content);
  }
  const entries = callsites(fixture, catalog(fixture))[api + ".load"];
  assert.equal(entries.length, 3);
  assert.deepEqual(
    entries[1].effects.map((effect) => effect.action),
    ["setSaved"],
  );
  assert.deepEqual(
    entries.map(({ line, kind, callback }) => [line, kind, callback]),
    [
      [5, "reference", "queryFn"],
      [6, "reference", "mutationFn"],
      [7, undefined, undefined],
    ],
  );
});

test("B07 records the five exchange operations once at their transport owner", () => {
  for (const name of [
    "getLessonExchangeRequests",
    "createLessonExchangeRequest",
    "getLessonExchangeRequestDetail",
    "approveLessonExchangeRequest",
    "rejectLessonExchangeRequest",
  ]) {
    const owners = expected.businesses.B07.filter((entry) => entry.functions.includes(name));
    assert.deepEqual(
      owners.map((entry) => entry.module),
      ["src/entities/requests/lesson-exchange/api/lessonExchange.api.ts"],
    );
  }
});

test("image upload wrappers retain endpoints through a named public import", (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "fsd-image-import-"));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const files = {
    "api/file/file.api.ts":
      "import { send as upload } from '@fsd/shared/api/file'; export function uploadProfileImage(file) {return upload('/profile',file)}",
    "src/shared/api/file/index.ts": "export { uploadImage as send } from './file.api';",
    "src/shared/api/file/file.api.ts":
      "export function uploadImage(endpoint,file) {return authClient.post(endpoint,file)}",
  };
  for (const [file, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(fixture, file)), { recursive: true });
    fs.writeFileSync(path.join(fixture, file), content);
  }
  assert.deepEqual(catalog(fixture).file.functions.uploadProfileImage?.requests, [
    { method: "POST", endpoint: "'/profile'", via: "upload" },
  ]);
});
