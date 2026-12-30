/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS tests. */
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  screens,
  validateBox,
  validateSources,
  makeManifest,
  resolveSourceRange,
  resolveApiId,
} = require("./inspector-metadata.cjs");

test("viewport coordinates must describe a visible region", () => {
  const viewport = { width: 390, height: 844 };
  assert.doesNotThrow(() => validateBox({ x: 1, y: 2, width: 30, height: 40 }, viewport));
  for (const box of [
    null,
    { x: -1, y: 0, width: 1, height: 1 },
    { x: 380, y: 0, width: 20, height: 1 },
    { x: 0, y: 0, width: 0, height: 1 },
  ]) {
    assert.throws(() => validateBox(box, viewport));
  }
});

test("all declared source anchors and business references exist", () => {
  assert.doesNotThrow(() => validateSources(process.cwd(), screens));
});

test("logical API references resolve only to a unique business-owned function", () => {
  const moved = "src/entities/learning/lesson/api/lesson.api.ts";
  const other = "src/features/lesson/api/lesson.api.ts";
  const api = {
    businesses: {
      B02: [
        { module: "lesson", functions: ["getMyLessons"] },
        { module: moved, functions: ["getLessons"] },
      ],
    },
    modules: {
      lesson: { functions: { getMyLessons: {} } },
      [moved]: { functions: { getLessons: {} } },
      [other]: { functions: { getLessons: {} } },
    },
  };
  assert.equal(resolveApiId("lesson.getLessons", "B02", api), moved + ".getLessons");
  assert.equal(resolveApiId("lesson.getMyLessons", "B02", api), "lesson.getMyLessons");
  assert.throws(() => resolveApiId("lesson.missing", "B02", api));
  assert.throws(() => resolveApiId("lesson.getLessons", "B99", api));
  api.businesses.B02.push({ module: other, functions: ["getLessons"] });
  assert.throws(() => resolveApiId("lesson.getLessons", "B02", api));
});

test("JSX ranges follow moved anchors and include the matching closing element", () => {
  const source = 'const view = <Panel aria-label="week">\n  <span />\n</Panel>;';
  const anchor = 'aria-label="week"';
  assert.deepEqual(resolveSourceRange(source, anchor), { startLine: 1, endLine: 3 });
  assert.deepEqual(resolveSourceRange("\n\n" + source, anchor), { startLine: 3, endLine: 5 });
  assert.throws(() => resolveSourceRange(source, 'aria-label="missing"'));
  assert.throws(() =>
    resolveSourceRange(source + '\nconst other = <Panel aria-label="week" />;', anchor),
  );
  assert.deepEqual(resolveSourceRange('const view = <Button aria-label="week" />;', anchor), {
    startLine: 1,
    endLine: 1,
  });
});

test("manifest requires all screens and starts pending publication", () => {
  const samples = screens.map((screen) => ({
    ...screen,
    scroll: { x: 0, y: 0 },
    image: { path: "images/" + screen.id + ".png", sha256: "a".repeat(64) },
    regions: screen.regions.map((region) => ({
      ...region,
      box: { x: 1, y: 2, width: 3, height: 4 },
    })),
  }));
  const resolved = validateSources(process.cwd(), screens);
  const manifest = makeManifest("b".repeat(40), "run-1", samples, resolved);
  assert.equal(manifest.publication.status, "pending");
  assert.equal(manifest.screens.length, 3);
  assert.deepEqual(
    manifest.screens[1].regions[0].links.apiIds,
    resolved[1].regions[0].links.apiIds,
  );
  assert.throws(() => makeManifest("bad", "run-1", samples, resolved));
  assert.throws(() => makeManifest("b".repeat(40), "run-1", samples.slice(1), resolved));
});

test("links each B02 region to the tracked timetable flow and rejects invalid references", () => {
  const resolved = validateSources(process.cwd(), screens);
  for (const screen of resolved) {
    for (const region of screen.regions) {
      assert.equal(region.links.flowPath, "docs/architecture/flows/timetable.md");
      assert.equal(region.links.workId, "B02");
      assert.deepEqual(region.links.stateIds, ["B02"]);
    }
  }
  for (const flowPath of ["../timetable.md", "docs/architecture/flows/missing.md"]) {
    const invalid = structuredClone(screens);
    invalid[0].regions[0].links.flowPath = flowPath;
    assert.throws(() => validateSources(process.cwd(), invalid));
  }
});

test("capture names preserve legacy manifests and use the architecture manifest for new output", () => {
  const { manifestNames } = require("./inspector-metadata.cjs");
  assert.deepEqual(manifestNames, {
    current: "architecture-manifest.json",
    legacy: "manifest.json",
  });
});

test("existing legacy or current capture prevents overwriting", (t) => {
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const {
    assertManifestAvailable,
    manifestNames,
    validateFlowPath,
  } = require("./inspector-metadata.cjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "inspector-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  assert.doesNotThrow(() => assertManifestAvailable(dir));
  for (const name of Object.values(manifestNames)) {
    const file = path.join(dir, name);
    fs.writeFileSync(file, "previous capture");
    assert.throws(() => assertManifestAvailable(dir), /Archive/);
    fs.unlinkSync(file);
  }
  assert.throws(() =>
    validateFlowPath(process.cwd(), "B99", "docs/architecture/flows/timetable.md"),
  );
});
