import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

// Only mutable GitHub fields may change within a cache generation. The workflow
// also checks the trusted dev revision and the Git tree of immutable reports.
export function layout(index) {
  assert(index.schemaVersion === 1 && index.mode === "analysis" && index.branches.length);
  return createHash("sha256")
    .update(
      JSON.stringify(
        index.branches.map((b) => [
          b.id,
          b.name,
          !!b.demo,
          b.reports.map((r) => [
            r.id,
            r.commit,
            r.file,
            r.date,
            !!r.gapBefore,
            !!r.orderUncertain,
            !!r.demoTemplate,
          ]),
        ]),
      ),
    )
    .digest("hex");
}
export function refreshIndex(current, cached, available) {
  assert.equal(layout(current), layout(cached));
  for (const [i, b] of current.branches.entries())
    for (const [j, entry] of b.reports.entries()) {
      const prior = cached.branches[i].reports[j];
      assert(prior.packed === 1 && prior.summaryFile === entry.file.slice(0, -5) + ".summary.json");
      for (const file of [entry.file, prior.summaryFile]) assert(available(file + ".gz"));
      for (const p of ["v8", "istanbul"]) {
        const digest = prior.coverageBlocks[p];
        assert(/^[0-9a-f]{64}$/.test(digest));
        assert(available("units-" + p + "-" + digest + ".json.gz"));
      }
      for (const key of ["packed", "coverageBlocks", "summaryFile", "policy", "continuity"])
        if (prior[key] !== undefined) entry[key] = prior[key];
    }
  return current;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const dest = process.argv[3];
  if (!dest) console.log(layout(data));
  else {
    const index = join(dest, "index.json");
    refreshIndex(data, JSON.parse(readFileSync(index, "utf8")), (file) =>
      existsSync(join(dest, file)),
    );
    writeFileSync(index, JSON.stringify(data) + "\n");
  }
}
