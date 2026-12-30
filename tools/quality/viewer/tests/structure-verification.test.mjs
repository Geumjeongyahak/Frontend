import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sanitizeStructure } from "../scripts/migration-data.mjs";

test("publishes valid structure paths and rejects unsafe paths and unknown states", () => {
  const data = sanitizeStructure({
    schemaVersion: 1,
    businesses: {
      A01: {
        status: "planned",
        legacy: ["app/(public)/page.tsx", "../private.ts", "https://evil.example/a.ts"],
        targets: ["src/_pages/public/home", "src/../../secret", "https://evil.example"],
        actual: [],
        decisions: ["private note"],
      },
      B01: {
        status: "unexpected",
        legacy: [],
        targets: [],
        actual: [
          "src/features/auth/login/index.ts",
          "src/../private.ts",
          "https://evil.example/a.ts",
        ],
      },
    },
  });
  assert.deepEqual(data.businesses[0], {
    id: "A01",
    status: "planned",
    legacy: ["app/(public)/page.tsx"],
    targets: ["src/_pages/public/home"],
    actual: [],
  });
  assert.deepEqual(data.businesses[1].actual, ["src/features/auth/login/index.ts"]);
  assert.equal(data.businesses[1].status, "unknown");
  assert.doesNotMatch(JSON.stringify(data), /evil|private/);
  assert.equal(sanitizeStructure(null).available, false);
  assert.equal(sanitizeStructure({ schemaVersion: 9 }).available, false);
});

test("renders planned paths and missing actual paths without links", () => {
  const compiled = buildSync({
    stdin: {
      contents: 'export { StructureVerification } from "./dashboard/src/StructureVerification";',
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    packages: "external",
    jsx: "automatic",
    write: false,
  });
  const require = createRequire(import.meta.url);
  const module = { exports: {} };
  new Function("require", "module", "exports", compiled.outputFiles[0].text)(
    require,
    module,
    module.exports,
  );
  const data = {
    businesses: [{ id: "A01", name: "홈" }],
    structure: {
      available: true,
      businesses: [
        {
          id: "A01",
          status: "planned",
          legacy: ["app/(public)/page.tsx"],
          targets: ["src/_pages/public/home"],
          actual: [],
        },
      ],
    },
  };
  const html = renderToStaticMarkup(
    React.createElement(module.exports.StructureVerification, { data }),
  );
  for (const text of [
    "미착수",
    "원본 경로",
    "예정 모듈",
    "실제 파일",
    "미기록",
    "src/_pages/public/home",
  ])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, /<a\s/);
});

test("the checked-in map retains every recorded business and path", () => {
  const map = JSON.parse(readFileSync("../../../docs/migration/migration-map.json", "utf8"));
  const structure = sanitizeStructure(map);
  assert.equal(structure.available, true);
  assert.equal(structure.businesses.length, Object.keys(map.businesses).length);
  for (const item of structure.businesses) {
    const original = map.businesses[item.id];
    for (const key of ["legacy", "targets", "actual"])
      assert.deepEqual(item[key], [...new Set(original[key])], item.id + "/" + key);
  }
});

test("preserves only the approved Entity cross-references in actual paths", () => {
  const approved = [
    "src/entities/content/channel/@x/content/post.ts",
    "src/entities/organization/classroom/@x/organization/user.ts",
    "src/entities/learning/subject/@x/organization/user.ts",
  ];
  const invalid = [
    "src/entities/organization/classroom/@x/organization/other.ts",
    "src/entities/learning/subject/@x/organization/user.ts?extra",
    "src/entities/content/channel/@x/content/../post.ts",
    "src/entities/content/channel/@x//content/post.ts",
    "src/entities/content/channel/@x/content/post.ts/extra",
    "src/entities/content/channel/@x/content/other.ts",
    "src/entities/content/channel/@other/content/post.ts",
    "src/features/content/channel/@x/content/post.ts",
    "src/entities/content/channel/@x/content/post.ts?token=secret",
  ];
  const [business] = sanitizeStructure({
    schemaVersion: 1,
    businesses: {
      C01: {
        status: "migrated",
        legacy: [...approved, ...invalid],
        targets: [...approved, ...invalid],
        actual: [...approved, ...invalid],
      },
    },
  }).businesses;
  assert.deepEqual(business.legacy, []);
  assert.deepEqual(business.targets, []);
  assert.deepEqual(business.actual, approved);
});
