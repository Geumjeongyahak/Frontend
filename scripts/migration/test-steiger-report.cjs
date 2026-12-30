/* eslint-disable @typescript-eslint/no-require-imports -- These tests use CommonJS. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { run } = require("./steiger-report.cjs");

function fixture(files, check) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "steiger-fixture-"));
  try {
    const contents = {
      "tsconfig.json": JSON.stringify({
        compilerOptions: {
          baseUrl: ".",
          paths: { "@fsd/*": ["src/*"] },
          moduleResolution: "bundler",
          module: "esnext",
        },
      }),
      ...files,
    };
    for (const [name, content] of Object.entries(contents)) {
      const file = path.join(root, name);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, content);
    }
    check(run(root));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

test("empty source is not a successful check", () => {
  fixture({}, (report) => assert.equal(report.status, "NOT RUN"));
  fixture({ "src/unclassified.ts": "export const value = 1;" }, (report) =>
    assert.equal(report.status, "NOT RUN"),
  );
});

test("accepts prefixed layers, grouped slices and explicit cross APIs", () => {
  fixture(
    {
      "src/_app/providers/index.ts": "export { provide } from './provide';",
      "src/_app/providers/provide.ts": "export const provide = 1;",
      "src/_pages/home/index.ts": "export { Home } from './ui/Home';",
      "src/_pages/home/ui/Home.ts":
        "import { action } from '@fsd/features/alpha'; export const Home = action;",
      "src/features/alpha/index.ts": "export { action } from './model/action';",
      "src/features/alpha/model/action.ts":
        "import { lesson } from '@fsd/entities/learning/lesson'; export const action = lesson;",
      "src/entities/learning/lesson/index.ts": "export const lesson = 1;",
      "src/entities/learning/lesson/@x/daily-schedule.ts": "export const lesson = 1;",
      "src/entities/learning/daily-schedule/index.ts":
        "export { schedule } from './model/schedule';",
      "src/entities/learning/daily-schedule/model/schedule.ts":
        "import { lesson } from '@fsd/entities/learning/lesson/@x/daily-schedule'; export const schedule = lesson;",
    },
    (report) => assert.equal(report.status, "PASS", JSON.stringify(report.diagnostics)),
  );
});

test("detects upward, sidestep, locality, wildcard and missing public API", () => {
  fixture(
    {
      "src/_pages/home/index.ts": "export { home } from './ui/home';",
      "src/_pages/home/ui/home.ts": "export const home = 1; export type Home = number;",
      "src/features/alpha/index.ts": "export * from './model/action';",
      "src/features/alpha/model/action.ts":
        "import { home } from '@fsd/_pages/home'; import { beta } from '@fsd/features/beta/model/beta'; import { local } from '@fsd/features/alpha/model/local'; export const action = home + beta + local;",
      "src/features/alpha/model/local.ts": "export const local = 1;",
      "src/features/alpha/model/dynamic.ts":
        "import type { Home } from '@fsd/_pages/home/ui/home'; export const load = () => import('@fsd/_pages/home'); export type Result = Home;",
      "src/features/alpha/model/relative.ts":
        "import { beta } from '../../beta/model/beta'; export const value = beta;",
      "src/features/beta/model/beta.ts": "export const beta = 1;",
    },
    (report) => {
      assert.equal(report.status, "FAIL");
      const json = JSON.stringify(report.diagnostics);
      for (const rule of [
        "fsd/forbidden-imports",
        "fsd/public-api",
        "fsd/no-public-api-sidestep",
        "fsd/import-locality",
        "fsd/no-wildcard-exports",
      ])
        assert.ok(json.includes(rule), rule + " missing: " + json);
      const upward = report.diagnostics.filter(
        (d) => d.ruleName === "fsd/forbidden-imports" && d.message.includes("higher layer"),
      );
      assert.ok(upward.some((d) => d.location.path.endsWith("action.ts")));
      assert.equal(upward.filter((d) => d.location.path.endsWith("dynamic.ts")).length, 2);
      assert.ok(
        report.diagnostics.some(
          (d) =>
            d.ruleName === "fsd/import-locality" &&
            d.location.path.endsWith("relative.ts") &&
            d.message.includes("should not be relative"),
        ),
      );
    },
  );
});
