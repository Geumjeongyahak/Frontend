import { test } from "node:test";
import assert from "node:assert/strict";
import { layout, refreshIndex } from "../scripts/publication-cache.mjs";
test("title-only publication reuses packed files, rejecting changed layouts or missing blocks", () => {
  const base = {
    schemaVersion: 1,
    mode: "analysis",
    branches: [
      { name: "dev", reports: [{ file: "a.json", title: "after", id: "a", commit: "a" }] },
    ],
  };
  const cached = structuredClone(base);
  Object.assign(cached.branches[0].reports[0], {
    title: "before",
    packed: 1,
    summaryFile: "a.summary.json",
    coverageBlocks: { v8: "0".repeat(64), istanbul: "1".repeat(64) },
  });
  assert.equal(layout(base), layout(cached));
  assert.throws(() => refreshIndex(base, cached, () => false));
  assert.equal(refreshIndex(base, cached, () => true).branches[0].reports[0].title, "after");
  base.branches[0].reports[0].gapBefore = true;
  assert.throws(() => refreshIndex(base, cached, () => true));
});
