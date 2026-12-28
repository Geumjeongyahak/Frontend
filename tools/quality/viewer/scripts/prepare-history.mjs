const original = JSON.parse(
  readFileSync(new URL("./original-policy.json", import.meta.url), "utf8"),
);
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Zero is a measured value. The two null-valued states need different encodings.
function point(metric) {
  if (metric.status === "measured" && Number.isFinite(metric.value)) return metric.value;
  if (metric.value === null && metric.status === "not_measured") return null;
  if (metric.value === null && metric.status === "not_applicable") return false;
  throw Error("Invalid metric status or value");
}

export function summarize(snapshot) {
  const { analysis: a, schemaVersion, scopes } = snapshot;
  const rows = Object.create(null);
  for (const { historyKey, kind, paths, metrics, coverage } of scopes) {
    // Anonymous or ambiguous symbols are deliberately incomparable between commits.
    if (!historyKey) continue;
    if (rows[historyKey]) throw Error("Duplicate history key: " + historyKey);
    const values = Object.fromEntries(Object.entries(metrics).map(([k, v]) => [k, point(v)]));
    for (const [provider, units] of Object.entries(coverage || {}))
      for (const [unit, value] of Object.entries(units))
        values[provider + "." + unit] = point(value);
    rows[historyKey] = { kind, paths, values };
  }
  if (!rows.root) throw Error("Missing root history key");
  const { commit, branch, mode, versions, scope, measurementPolicy, sonarVersion } = a;
  return {
    schemaVersion,
    analysis: {
      commit,
      branch,
      mode,
      versions,
      scope,
      measurementPolicy,
      sonarVersion,
      policy: a.policy,
    },
    rows,
  };
}

// Run only against the staged publication directory, never the canonical history.
export function prepareHistory(directory, compact = false) {
  // Compression is only permitted inside the throwaway Pages build.
  if (
    compact &&
    (existsSync(join(directory, ".git")) || !existsSync(join(directory, "..", "index.html")))
  )
    throw Error("Expected a staged Pages build");
  let bytes = 0;
  const coverageBlocks = new Map();
  function pack(file, value) {
    const compressed = gzipSync(JSON.stringify(value));
    bytes += compressed.length;
    writeFileSync(join(directory, file + ".gz"), compressed);
  }
  const index = join(directory, "index.json");
  const manifest = JSON.parse(readFileSync(index, "utf8"));
  if (manifest.schemaVersion !== 1 || manifest.mode !== "analysis" || !manifest.branches.length)
    throw Error("Expected official history");
  for (const branch of manifest.branches) {
    if (branch.demo || !branch.reports.length) throw Error("Invalid branch");
    let previousKeys = new Map(),
      previousCommit;
    const seen = new Set();
    for (const entry of branch.reports) {
      if (
        entry.demoTemplate ||
        !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(entry.file) ||
        !/^[0-9a-f]{40}$/.test(entry.commit)
      )
        throw Error("Invalid report path or commit");
      const snapshot = JSON.parse(readFileSync(join(directory, entry.file), "utf8"));
      if (
        snapshot.schemaVersion !== "1.0.0" ||
        snapshot.analysis.mode !== "analysis" ||
        snapshot.analysis.demo ||
        snapshot.analysis.branch !== branch.name ||
        snapshot.analysis.commit !== entry.commit ||
        snapshot.files.some((f) => "source" in f || !Number.isSafeInteger(f.lines) || f.lines < 0)
      )
        throw Error("Invalid public report " + entry.file);
      // Only the staged copy carries continuity IDs. Paths and source coordinates stay at the measured revision.
      if (compact) {
        const keys = new Map();
        const links =
          entry.continuity?.previousCommit === previousCommit &&
          !entry.gapBefore &&
          !entry.orderUncertain
            ? new Map((entry.continuity?.links ?? []).map((l) => [l.to, l.from]))
            : new Map();
        for (const s of snapshot.scopes) {
          if (!s.historyKey) continue;
          const key = s.historyKey;
          const prior = previousKeys.get(links.get(key) ?? key);
          s.historyKey = prior ?? (seen.has(key) ? entry.commit + ":" + key : key);
          keys.set(key, s.historyKey);
          seen.add(key);
        }
        previousKeys = keys;
        previousCommit = entry.commit;
      }
      if (!snapshot.analysis.policy && original.commits.includes(entry.commit)) {
        snapshot.analysis.policy = original.policy;
        entry.policy = original.policy;
      }
      entry.summaryFile = entry.file.slice(0, -5) + ".summary.json";
      if (compact) {
        const summary = summarize(snapshot);
        pack(entry.summaryFile, summary);
        entry.coverageBlocks = {};
        for (const provider of ["v8", "istanbul"]) {
          const details = snapshot.coverageDetails[provider];
          const digest = createHash("sha256").update(JSON.stringify(details)).digest("hex");
          const file = "units-" + provider + "-" + digest + ".json";
          entry.coverageBlocks[provider] = digest;
          if (!coverageBlocks.has(file)) {
            pack(file, { digest, provider, details });
            coverageBlocks.set(file, true);
          }
        }
        snapshot.coverageDetails = { v8: {}, istanbul: {} };
        pack(entry.file, snapshot);
        entry.packed = 1;
        unlinkSync(join(directory, entry.file));
      } else
        writeFileSync(
          join(directory, entry.summaryFile),
          JSON.stringify(summarize(snapshot)) + "\n",
        );
    }
  }
  if (compact) console.log("Compressed history bytes", bytes);
  writeFileSync(index, JSON.stringify(manifest) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error("Expected a publication data directory");
  prepareHistory(resolve(process.argv[2]), process.argv[3] === "--compact");
}
