import test from "node:test";
import assert from "node:assert/strict";
import { readInspector } from "../scripts/inspector-data.mjs";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

test("missing or unapproved captures never expose image data", () => {
  const sha = "a".repeat(40);
  assert.equal(readInspector("/missing", sha).status, "unavailable");
  const manifest = {
    schemaVersion: 1,
    revision: sha,
    publication: { status: "pending" },
    screens: [],
  };
  assert.equal(readInspector("/missing", sha, manifest).status, "unavailable");
  manifest.publication.status = "approved";
  assert.equal(readInspector("/missing", "b".repeat(40), manifest).status, "unavailable");
});

test("historical captures require an approved first-parent merge and pinned image", () => {
  const root = mkdtempSync(join(tmpdir(), "inspector-history-"));
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: "pipe" }).trim();
  const put = (path, data) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), data);
  };
  try {
    git("init");
    git("config", "user.name", "Fixture");
    git("config", "user.email", "fixture@example.test");
    put("components/Example.tsx", "export function Example() { return null; }\n");
    git("add", ".");
    git("commit", "-m", "base");
    const base = git("rev-parse", "HEAD");
    git("checkout", "-b", "fixture-feature");
    git("commit", "--allow-empty", "-m", "feature");
    const prHead = git("rev-parse", "HEAD");
    git("checkout", "--detach", base);
    git("merge", "--no-ff", "-m", "Merge pull request #1 from fixture", "fixture-feature");
    const measured = git("rev-parse", "HEAD");
    git("update-ref", "refs/remotes/origin/migration/fsd", measured);
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=",
      "base64",
    );
    const manifest = {
      schemaVersion: 1,
      revision: measured,
      publication: { status: "approved" },
      screens: [
        {
          id: "admin",
          title: "관리자",
          route: "/admin",
          role: "admin",
          state: "copy",
          viewport: { width: 1, height: 1 },
          scroll: { x: 0, y: 0 },
          image: { path: "images/a.png", sha256: createHash("sha256").update(png).digest("hex") },
          regions: [
            {
              id: "copy",
              label: "복사",
              box: { x: 0, y: 0, width: 1, height: 1 },
              source: {
                path: "components/Example.tsx",
                startLine: 1,
                endLine: 1,
                layer: "legacy",
                slice: "example",
                segment: "ui",
              },
            },
          ],
        },
      ],
    };
    const file = "docs/quality/inspector/architecture-manifest.json";
    put("docs/quality/inspector/images/a.png", png);
    put(file, JSON.stringify(manifest));
    put("components/Example.tsx", "\n\nexport function Example() { return null; }\n");
    git("add", ".");
    git("commit", "-m", "store reviewed capture");
    const build = git("rev-parse", "HEAD");
    const result = readInspector(root, build);
    assert.equal(result.status, "available");
    assert.equal(result.kind, "historical");
    assert.equal(result.revision, measured);
    assert.equal(result.buildRevision, build);
    assert.equal(result.screens[0].regions[0].source.endLine, 1);
    // A dev merge keeps the integration history on its second parent.
    git("checkout", "--detach", base);
    git("commit", "--allow-empty", "-m", "dev change");
    git("merge", "--no-ff", "-m", "Merge migration into dev", build);
    const devBuild = git("rev-parse", "HEAD");
    assert.equal(readInspector(root, devBuild).status, "available");
    // After branch deletion only an official dev merge can vouch for this capture.
    git("update-ref", "-d", "refs/remotes/origin/migration/fsd");
    const dev = "refs/remotes/origin/dev";
    const subject = "Merge pull request #2 from Geumjeongyahak/migration/fsd";
    const devParent = git("rev-parse", devBuild + "^1");
    const merge = (parents, title = subject) =>
      git("commit-tree", build + "^{tree}", ...parents.flatMap((p) => ["-p", p]), "-m", title);
    const official = merge([devParent, build]);
    assert.equal(readInspector(root, official).status, "unavailable");
    for (const invalid of [
      devBuild,
      merge([devParent, build], subject + "-preview"),
      merge([devParent, build, prHead]),
      merge([build, devParent]),
      merge([devParent, official], "Merge another branch"),
    ]) {
      git("update-ref", dev, invalid);
      assert.equal(readInspector(root, invalid).status, "unavailable");
    }
    const later = git("commit-tree", build + "^{tree}", "-p", official, "-m", "later dev change");
    git("update-ref", dev, later);
    assert.equal(readInspector(root, devBuild).status, "unavailable");
    assert.equal(readInspector(root, later).status, "available");
    git("update-ref", "refs/remotes/origin/migration/fsd", measured);
    // Identical files without the measured history cannot establish provenance.
    const unrelated = git("commit-tree", git("rev-parse", build + "^{tree}"), "-m", "unrelated");
    assert.equal(readInspector(root, unrelated).status, "unavailable");
    git("checkout", "--detach", build);
    for (const change of [
      { revision: prHead },
      { revision: base },
      { publication: { status: "pending" } },
      {
        screens: [
          { ...manifest.screens[0], image: { path: "images/a.png", sha256: "0".repeat(64) } },
        ],
      },
    ]) {
      put(file, JSON.stringify({ ...manifest, ...change }));
      git("add", ".");
      git("commit", "-m", "invalid capture");
      assert.equal(readInspector(root, git("rev-parse", "HEAD")).status, "unavailable");
    }
    const tree = git("rev-parse", "HEAD^{tree}");
    const fakeMerge = git(
      "commit-tree",
      tree,
      "-p",
      git("rev-parse", "HEAD"),
      "-p",
      prHead,
      "-m",
      "Merge pull request #999 from fixture",
    );
    git("checkout", "--detach", fakeMerge);
    put(file, JSON.stringify({ ...manifest, revision: fakeMerge }));
    git("add", file);
    git("commit", "-m", "unmerged PR preview");
    assert.equal(readInspector(root, git("rev-parse", "HEAD")).status, "unavailable");
    const current = git("rev-parse", "HEAD");
    const local = { ...manifest, revision: current };
    put(".quality-results/inspector/images/a.png", png);
    put(".quality-results/inspector/manifest.json", JSON.stringify(local));
    assert.equal(readInspector(root, current).kind, "current");
    put(
      ".quality-results/inspector/architecture-manifest.json",
      JSON.stringify({ ...local, publication: { status: "pending" } }),
    );
    assert.equal(readInspector(root, current).status, "unavailable");
    put(".quality-results/inspector/architecture-manifest.json", JSON.stringify(local));
    assert.equal(readInspector(root, current).kind, "current");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("verifies image, revision, source and linked records against a tracked fixture", () => {
  const root = mkdtempSync(join(tmpdir(), "inspector-"));
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: "pipe" }).trim();
  const put = (path, data) => {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), data);
  };
  try {
    git("init");
    git("config", "user.name", "Fixture");
    git("config", "user.email", "fixture@example.test");
    put(
      "components/Example.tsx",
      'import { getSubjectsForCell as pick, getPeriodSubject } from "@fsd/entities/learning/subject";\nexport function Example() {\n  return helper();\n}\nfunction helper() { return pick(); }\nfunction unused() { return getPeriodSubject(); }\n',
    );
    put(
      "src/entities/learning/subject/index.ts",
      'export { getSubjectsForCell, getPeriodSubject } from "./model/selectSubjects";\n',
    );
    put(
      "src/entities/learning/subject/model/selectSubjects.ts",
      "export function getSubjectsForCell() { return []; }\nexport function getPeriodSubject() { return null; }\n",
    );
    put(
      "components/Shadow.tsx",
      'import { getSubjectsForCell } from "@fsd/entities/learning/subject";\nexport function Shadow(getSubjectsForCell) { return getSubjectsForCell(); }\n',
    );
    put(
      "components/TypeOnly.tsx",
      'import type { getSubjectsForCell } from "@fsd/entities/learning/subject";\nexport function TypeOnly() { return getSubjectsForCell(); }\n',
    );
    put(
      "src/entities/learning/subject/ambiguous.ts",
      'export { getSubjectsForCell } from "./model/selectSubjects";\nexport { getSubjectsForCell } from "./model/other";\n',
    );
    put(
      "src/entities/learning/subject/model/other.ts",
      "export function getSubjectsForCell() { return []; }\n",
    );
    put(
      "components/Ambiguous.tsx",
      'import { getSubjectsForCell } from "@fsd/entities/learning/subject/ambiguous";\nexport function Example() { return getSubjectsForCell(); }\n',
    );
    put(
      "docs/migration/verification-matrix.json",
      JSON.stringify({ businesses: [{ id: "B02" }], scenarios: [{ id: "B02-normal" }] }),
    );
    put(
      "docs/migration/api-map.json",
      JSON.stringify({ businesses: { B02: [{ module: "subject", functions: ["getSubjects"] }] } }),
    );
    put("docs/migration/state-map.json", JSON.stringify({ businesses: { B02: {} } }));
    git("add", ".");
    git("commit", "-m", "fixture");
    const revision = git("rev-parse", "HEAD");
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=",
      "base64",
    );
    put(".quality-results/inspector/images/a.png", png);
    const manifest = {
      schemaVersion: 1,
      revision,
      publication: { status: "approved" },
      screens: [
        {
          id: "admin",
          title: "관리자",
          route: "/admin",
          role: "admin",
          state: "copy",
          viewport: { width: 1, height: 1 },
          scroll: { x: 0, y: 0 },
          image: { path: "images/a.png", sha256: createHash("sha256").update(png).digest("hex") },
          regions: [
            {
              id: "modal",
              label: "복사",
              box: { x: 0, y: 0, width: 1, height: 1 },
              source: {
                path: "components/Example.tsx",
                startLine: 2,
                endLine: 3,
                layer: "legacy",
                slice: "example",
                segment: "ui",
              },
              links: {
                workId: "B02",
                scenarioIds: ["B02-normal", "missing"],
                apiIds: ["subject.getSubjects"],
                stateIds: ["B02"],
              },
            },
          ],
        },
      ],
    };
    const result = readInspector(root, revision, manifest);
    assert.equal(result.status, "available");
    assert.equal(result.screens[0].regions[0].source.endLine, 3);
    const functions = result.screens[0].regions[0].source.functions;
    assert.deepEqual(functions.find((f) => f.name === "getSubjectsForCell").declaration, {
      path: "src/entities/learning/subject/model/selectSubjects.ts",
      startLine: 1,
      endLine: 1,
    });
    assert.equal(functions.find((f) => f.name === "getPeriodSubject").declaration, null);
    for (const path of [
      "components/Shadow.tsx",
      "components/Ambiguous.tsx",
      "components/TypeOnly.tsx",
    ]) {
      manifest.screens[0].regions[0].source = {
        ...manifest.screens[0].regions[0].source,
        path,
        startLine: 2,
        endLine: 2,
      };
      assert.equal(
        readInspector(root, revision, manifest).screens[0].regions[0].source.functions.find(
          (f) => f.name === "getSubjectsForCell",
        ).declaration,
        null,
      );
    }
    manifest.screens[0].regions[0].source = {
      path: "components/Example.tsx",
      startLine: 2,
      endLine: 3,
      layer: "legacy",
      slice: "example",
      segment: "ui",
    };
    assert.deepEqual(result.screens[0].regions[0].links.scenarioIds, ["B02-normal"]);
    assert.deepEqual(result.screens[0].regions[0].links.apiIds, ["subject.getSubjects"]);
    manifest.screens[0].regions[0].source.endLine = 99;
    assert.equal(readInspector(root, revision, manifest).screens[0].regions[0].source, null);
    manifest.screens[0].image.sha256 = "0".repeat(64);
    assert.equal(readInspector(root, revision, manifest).status, "unavailable");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("renders missing evidence and selectable regions", () => {
  const compiled = buildSync({
    stdin: {
      contents: 'export { ArchitectureInspector } from "./dashboard/src/ArchitectureInspector";',
      resolveDir: process.cwd(),
      loader: "ts",
    },
    bundle: true,
    platform: "node",
    format: "cjs",
    packages: "external",
    jsx: "automatic",
    loader: { ".css": "empty" },
    write: false,
  });
  const require = createRequire(import.meta.url);
  const module = { exports: {} };
  new Function("require", "module", "exports", compiled.outputFiles[0].text)(
    require,
    module,
    module.exports,
  );
  const Component = module.exports.ArchitectureInspector;
  const missing = renderToStaticMarkup(React.createElement(Component, { onBack() {} }));
  assert.match(missing, /화면 자료가 없습니다/);
  const data = {
    status: "available",
    revision: "a".repeat(40),
    screens: [
      {
        id: "admin",
        title: "관리자",
        role: "admin",
        route: "/admin",
        state: "copy",
        viewport: { width: 100, height: 100 },
        scroll: { x: 0, y: 0 },
        image: "data:image/png;base64,AA==",
        regions: [{ id: "modal", label: "복사 모달", box: { x: 0, y: 0, width: 50, height: 50 } }],
      },
    ],
  };
  const html = renderToStaticMarkup(React.createElement(Component, { data, onBack() {} }));
  assert.match(html, /복사 모달/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /width:50%/);
});

test("rejects unsafe image paths and invalid coordinates", () => {
  const sha = "a".repeat(40);
  const manifest = {
    schemaVersion: 1,
    revision: sha,
    publication: { status: "approved" },
    screens: [
      {
        id: "admin",
        title: "관리자",
        route: "/admin",
        role: "admin",
        state: "copy",
        viewport: { width: 100, height: 100 },
        scroll: { x: 0, y: 0 },
        image: { path: "../secret.png", sha256: "c".repeat(64) },
        regions: [
          {
            id: "modal",
            label: "복사",
            locator: "dialog",
            box: { x: -1, y: 0, width: 20, height: 20 },
            source: null,
          },
        ],
      },
    ],
  };
  assert.equal(readInspector("/missing", sha, manifest).status, "unavailable");
});
