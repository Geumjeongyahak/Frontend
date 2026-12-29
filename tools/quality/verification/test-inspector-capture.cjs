/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS tests. */
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  screens,
  validateBox,
  validateSources,
  makeManifest,
  resolveSourceRange,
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
  assert.throws(() => makeManifest("bad", "run-1", samples, resolved));
  assert.throws(() => makeManifest("b".repeat(40), "run-1", samples.slice(1), resolved));
});
