/* eslint-disable @typescript-eslint/no-require-imports -- These scripts use CommonJS. */
const test = require("node:test");
const assert = require("node:assert/strict");
const { check } = require("./check-fsd.cjs");

const base = {
  "src/_pages/home/index.ts": "export { Home } from './ui/Home';",
  "src/_pages/home/ui/Home.tsx": "export const Home = 1;",
  "src/widgets/header/index.ts": "export { Header } from './ui/Header';",
  "src/widgets/header/ui/Header.tsx": "export const Header = 1;",
  "src/features/alpha/index.ts": "export { action } from './model/action';",
  "src/features/alpha/model/action.ts": "export const action = 1;",
  "src/features/beta/index.ts": "export const beta = 1;",
  "src/entities/learning/lesson/index.ts": "export const lesson = 1;",
  "src/entities/learning/lesson/@x/daily-schedule.ts": "export const lesson = 1;",
  "src/entities/learning/daily-schedule/index.ts": "export const schedule = 1;",
  "src/entities/learning/daily-schedule/model/use.ts": "",
  "src/shared/ui/button/index.ts": "export const Button = 1;",
  "src/shared/ui/button/inner.ts": "export const inner = 1;",
  "src/shared/lib/date.ts": "export const date = 1;",
  "src/_app/providers/index.ts": "export { Provider } from './ui/Provider';",
  "src/_app/providers/ui/Provider.tsx": "export const Provider = 1;",
  "components/legacy.ts": "export const legacy = 1;",
  "app/page.tsx": "",
};

function findings(file, source, exceptions) {
  const files = new Map(Object.entries({ ...base, [file]: source }));
  return check(files, exceptions)
    .map(({ rule }) => rule)
    .sort();
}

test("allows downward, same-slice, shared and route public imports", () => {
  assert.deepEqual(
    findings(
      "src/_pages/home/ui/Home.tsx",
      [
        "import { Header } from '@fsd/widgets/header';",
        "import { action } from '@/src/features/alpha';",
        "import { Button } from '@fsd/shared/ui/button';",
        "import { date } from '@fsd/shared/lib/date';",
        "import type { Home } from './Home';",
      ].join("\n"),
    ),
    [],
  );
  assert.deepEqual(findings("app/page.tsx", "import { Home } from '@fsd/_pages/home';"), []);
  assert.deepEqual(
    findings("components/legacy.ts", "import { action } from '@fsd/features/alpha';"),
    [],
  );
});

test("rejects upward, same-layer, private and legacy reverse references", () => {
  assert.deepEqual(
    findings(
      "src/features/alpha/model/action.ts",
      [
        "import type { Home } from '@fsd/_pages/home';",
        "export { beta } from '@fsd/features/beta';",
        "import { inner } from '@fsd/shared/ui/button/inner';",
        "const legacy = import('@/components/legacy');",
        "import { Header } from '@fsd/widgets/header/ui/Header';",
      ].join("\n"),
    ),
    [
      "legacy-reverse",
      "private-shared-entry",
      "private-slice-entry",
      "same-layer-slice",
      "upward",
      "upward",
    ].sort(),
  );
  assert.deepEqual(
    findings("app/page.tsx", "import type { Home } from '@fsd/_pages/home/ui/Home';"),
    ["private-slice-entry"],
  );
  assert.deepEqual(findings("src/features/alpha/model/action.ts", "import '@/missing';"), [
    "unresolved-internal",
  ]);
});

test("checks type imports, re-exports, require and wildcard public exports", () => {
  assert.deepEqual(findings("src/features/alpha/index.ts", "export * from './model/action';"), [
    "wildcard-public-export",
  ]);
  assert.deepEqual(
    findings(
      "src/features/alpha/model/action.ts",
      [
        "type A = import('@fsd/features/beta').Beta;",
        "const b = require('@/components/legacy');",
        "export type { Home } from '@fsd/_pages/home';",
      ].join("\n"),
    ),
    ["legacy-reverse", "same-layer-slice", "upward"].sort(),
  );
});

test("requires relative internal imports and public App entries", () => {
  assert.deepEqual(
    findings(
      "src/features/alpha/model/action.ts",
      [
        "import { action } from '@fsd/features/alpha/model/action';",
        "import { action as publicAction } from '../index';",
      ].join("\n"),
    ),
    ["same-slice-alias", "self-public-entry"].sort(),
  );
  assert.deepEqual(
    findings("app/layout.tsx", "import { Provider } from '@fsd/_app/providers';"),
    [],
  );
  assert.deepEqual(
    findings("app/layout.tsx", "import { Provider } from '@fsd/_app/providers/ui/Provider';"),
    ["private-app-entry"],
  );
});

test("entity cross references require the named consumer and documented exception", () => {
  const file = "src/entities/learning/daily-schedule/model/use.ts";
  const source = "import { lesson } from '@fsd/entities/learning/lesson/@x/daily-schedule';";
  const exception = {
    provider: "src/entities/learning/lesson",
    consumer: "src/entities/learning/daily-schedule",
    reason: "Schedule needs the lesson identifier",
    removalCondition: "Schedule owns the identifier contract",
  };
  assert.deepEqual(findings(file, source), ["entity-exception", "same-layer-slice"].sort());
  assert.deepEqual(findings(file, source, [exception]), []);
  assert.deepEqual(
    findings(file, source, [{ ...exception, removalCondition: "" }]),
    ["entity-exception", "same-layer-slice"].sort(),
  );
  assert.deepEqual(
    findings(file, "import { lesson } from '@fsd/entities/learning/lesson';", [exception]),
    ["same-layer-slice"],
  );
});

test("checks missing FSD imports from legacy routes including dotted module names", () => {
  assert.deepEqual(
    findings(
      "app/page.tsx",
      [
        "import '@fsd/shared/api/missing';",
        "import type { A } from '@fsd/entities/learning/lesson/api/absent.dto';",
        "import '@fsd/shared/styles/base.css';",
        "import '@/legacy-only';",
      ].join("\n"),
    ),
    ["unresolved-internal", "unresolved-internal"],
  );
});
test("App and Shared public entries require explicit exports", () => {
  for (const file of ["src/_app/providers/index.ts", "src/shared/ui/button/index.ts"]) {
    assert.deepEqual(findings(file, "export * from 'some-package';"), ["wildcard-public-export"]);
  }
});

test("default user DTO exceptions permit only the documented type imports", () => {
  const file = "src/entities/organization/user/api/user.dto.ts";
  const fixtures = {
    ...base,
    "src/entities/organization/user/index.ts": "",
    "src/entities/organization/user/api/user.dto.ts": "",
    "src/entities/organization/classroom/@x/organization/user.ts":
      "export type ClassroomType = string;",
    "src/entities/learning/subject/@x/organization/user.ts":
      "export type SubjectDayOfWeek = string;",
    "src/entities/organization/classroom/@x/user.ts": "export type ClassroomType = string;",
  };
  function rules(source, target = file) {
    return check(new Map(Object.entries({ ...fixtures, [target]: source })))
      .map(({ rule }) => rule)
      .sort();
  }
  const classroom = "@fsd/entities/organization/classroom/@x/organization/user";
  const subject = "@fsd/entities/learning/subject/@x/organization/user";
  assert.deepEqual(
    rules(
      "import type { ClassroomType } from '" +
        classroom +
        "';\n" +
        "import { type SubjectDayOfWeek } from '" +
        subject +
        "';",
    ),
    [],
  );
  for (const source of [
    "import { ClassroomType } from '" + classroom + "';",
    "import { type ClassroomType, other } from '" + classroom + "';",
    "import type { Other } from '" + classroom + "';",
    "export type { ClassroomType } from '" + classroom + "';",
    "type A = typeof import('" + classroom + "');",
    "const a = import('" + classroom + "');",
    "import type * as C from '" + classroom + "';",
  ]) {
    assert.deepEqual(rules(source), ["entity-exception", "same-layer-slice"], source);
  }
  assert.deepEqual(
    rules(
      "import type { ClassroomType } from '" + classroom + "';",
      "src/entities/organization/user/api/other.ts",
    ),
    ["entity-exception", "same-layer-slice"],
  );
  assert.deepEqual(
    rules(
      "import type { ClassroomType } from '" + classroom + "';",
      "src/entities/learning/daily-schedule/model/use.ts",
    ),
    ["entity-exception", "same-layer-slice"],
  );
});

test("default exceptions reject the shortened consumer path", () => {
  const files = new Map(
    Object.entries({
      "src/entities/organization/user/api/user.dto.ts":
        "import type { ClassroomType } from '@fsd/entities/organization/classroom/@x/user';",
      "src/entities/organization/user/index.ts": "",
      "src/entities/organization/classroom/@x/user.ts": "export type ClassroomType = string;",
    }),
  );
  assert.deepEqual(
    check(files)
      .map(({ rule }) => rule)
      .sort(),
    ["entity-exception", "same-layer-slice"],
  );
});

test("default channel exception permits only ChannelType in the post DTO", () => {
  const file = "src/entities/content/post/api/post.dto.ts";
  const target = "@fsd/entities/content/channel/@x/content/post";
  const fixtures = {
    ...base,
    "src/entities/content/channel/index.ts": "",
    "src/entities/content/channel/@x/content/post.ts":
      "export type { ChannelType } from '../../api/channel.dto';",
    "src/entities/content/channel/api/channel.dto.ts": "export type ChannelType = string;",
    "src/entities/content/post/index.ts": "",
    [file]: "",
    "src/entities/content/post/api/other.ts": "",
    "src/entities/content/other/index.ts": "",
    "src/entities/content/other/api/other.ts": "",
  };
  function rules(source, consumer = file) {
    return check(new Map(Object.entries({ ...fixtures, [consumer]: source })))
      .map(({ rule }) => rule)
      .sort();
  }
  assert.deepEqual(rules("import type { ChannelType } from '" + target + "';"), []);
  for (const source of [
    "import { ChannelType } from '" + target + "';",
    "import type { Other } from '" + target + "';",
    "export type { ChannelType } from '" + target + "';",
    "const x = import('" + target + "');",
  ]) {
    assert.deepEqual(rules(source), ["entity-exception", "same-layer-slice"], source);
  }
  for (const consumer of [
    "src/entities/content/post/api/other.ts",
    "src/entities/content/other/api/other.ts",
  ]) {
    assert.deepEqual(
      rules("import type { ChannelType } from '" + target + "';", consumer),
      ["entity-exception", "same-layer-slice"],
      consumer,
    );
  }
});
