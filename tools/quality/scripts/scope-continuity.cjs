// Build a derived, adjacent-report index in the staged Pages directory.
// No repository checkout, rename or source text is written to the history.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");

const isCommit = (value) => typeof value === "string" && /^[a-f0-9]{40}$/.test(value);

function git(repo, ...args) {
  return execFileSync("git", args, {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
}

function tree(repo, commit) {
  const files = new Map(),
    byBlob = new Map();
  for (const row of git(repo, "ls-tree", "-rz", "--full-tree", commit).split("\0")) {
    const match = /^100(?:644|755) blob ([a-f0-9]+)\t(.+)$/s.exec(row);
    if (!match) continue;
    const [, blob, file] = match;
    files.set(file, blob);
    const paths = byBlob.get(blob) || [];
    paths.push(file);
    byBlob.set(blob, paths);
  }
  return { files, byBlob };
}

function selectable(snapshot) {
  const scopes = new Map();
  for (const { historyKey, kind, name, location, path: file } of snapshot.scopes) {
    if (!historyKey || !["file", "fn", "class"].includes(kind) || name === "(anonymous)") continue;
    const p = kind === "file" ? file : location?.path;
    if (!p || !/\.(tsx?|jsx?)$/.test(p)) continue;
    assert(!scopes.has(historyKey), "Duplicate scope identity");
    scopes.set(historyKey, { key: historyKey, kind, name, path: p, location });
  }
  return scopes;
}

function pair(before, after, reason) {
  return {
    from: before.key,
    to: after.key,
    kind: before.kind,
    beforePath: before.path,
    afterPath: after.path,
    reason,
  };
}

// Match complete symbol declarations as candidates only. Comparing text here
// helps describe splits and joins without assigning identity by name or line.
function declaration(repo, files, scope, cache) {
  const blob = files.get(scope.path);
  if (!blob || !scope.location || !scope.name) return;
  const { startLine, startColumn, endLine, endColumn } = scope.location;
  if (![startLine, startColumn, endLine, endColumn].every((n) => Number.isInteger(n) && n > 0))
    return;
  if (!cache.has(blob)) cache.set(blob, git(repo, "cat-file", "blob", blob).split(/\r?\n/));
  const lines = cache.get(blob).slice(startLine - 1, endLine);
  if (!lines.length || lines.length !== endLine - startLine + 1) return;
  lines[lines.length - 1] = lines.at(-1).slice(0, endColumn - 1);
  lines[0] = lines[0].slice(startColumn - 1);
  const text = lines.join("\n").trim();
  if (text.length < 8) return;
  return scope.kind + ":" + text.replace(scope.name, "<symbol>");
}

function relateChanges(repo, previous, current, missing, added, result) {
  const beforeFiles = new Map(missing.filter((s) => s.kind === "file").map((s) => [s.path, s]));
  const afterFiles = new Map(added.filter((s) => s.kind === "file").map((s) => [s.path, s]));
  const priorTree = tree(repo, previous.commit),
    nextTree = tree(repo, current.commit);
  const destinations = new Map(),
    linked = new Set();
  const append = (a, b, reason) => {
    result.links.push(pair(a, b, reason));
    linked.add(a.key);
    linked.add(b.key);
  };
  for (const [p, scope] of beforeFiles) {
    const blob = priorTree.files.get(p);
    if (!blob || nextTree.files.has(p)) continue;
    const targets = nextTree.byBlob.get(blob) ?? [];
    for (const target of targets) {
      const after = afterFiles.get(target);
      if (!after || priorTree.files.has(target)) continue;
      if (priorTree.byBlob.get(blob).length === 1 && targets.length === 1) {
        destinations.set(p, target);
        append(scope, after, "unique-blob");
      } else result.candidates.push(pair(scope, after, "ambiguous-blob"));
    }
  }
  // Only an exact one-to-one file move can carry a named, unique symbol.
  for (const scope of missing) {
    if (scope.kind === "file" || !destinations.has(scope.path)) continue;
    const prefix = scope.kind + ":" + scope.path + ":";
    if (!scope.key.startsWith(prefix)) continue;
    const target = destinations.get(scope.path);
    const after = current.scopes.get(
      scope.kind + ":" + target + ":" + scope.key.slice(prefix.length),
    );
    if (
      !after ||
      previous.scopes.has(after.key) ||
      after.kind !== scope.kind ||
      after.path !== target ||
      !scope.name ||
      after.name !== scope.name
    )
      continue;
    if (
      ["startLine", "startColumn", "endLine", "endColumn"].every(
        (k) => Number.isInteger(scope.location[k]) && scope.location[k] === after.location[k],
      )
    ) {
      append(scope, after, "same-declaration");
    }
  }

  // Git's similarity heuristic is not proof of identity.
  if (beforeFiles.size && afterFiles.size) {
    const diff = git(
      repo,
      "diff",
      "--no-ext-diff",
      "--no-textconv",
      "--name-status",
      "-z",
      "--find-renames=50%",
      "--diff-filter=R",
      previous.commit,
      current.commit,
      "--",
    ).split("\0");
    for (let i = 0; i + 2 < diff.length; i += 3) {
      const a = beforeFiles.get(diff[i + 1]),
        b = afterFiles.get(diff[i + 2]);
      if (
        a &&
        b &&
        !linked.has(a.key) &&
        !linked.has(b.key) &&
        priorTree.files.get(a.path) !== nextTree.files.get(b.path)
      ) {
        result.candidates.push(pair(a, b, "similar-file"));
      }
    }
  }
  const unmatched = (s) => s.kind !== "file" && !linked.has(s.key);
  const oldSymbols = missing.filter(unmatched),
    newSymbols = added.filter(unmatched);
  if (!oldSymbols.length || !newSymbols.length) return;
  const cache = new Map(),
    byText = new Map();
  for (const s of newSymbols) {
    const sig = declaration(repo, nextTree.files, s, cache);
    if (!sig) continue;
    const matches = byText.get(sig) ?? [];
    matches.push(s);
    byText.set(sig, matches);
  }
  for (const s of oldSymbols) {
    const sig = declaration(repo, priorTree.files, s, cache);
    if (!sig) continue;
    for (const peer of byText.get(sig) ?? [])
      result.candidates.push(pair(s, peer, "related-declaration"));
  }
}

function buildContinuity(previousSnapshot, currentSnapshot, repo = process.cwd()) {
  const previous = {
    commit: previousSnapshot.analysis.commit,
    scopes: selectable(previousSnapshot),
  };
  const current = { commit: currentSnapshot.analysis.commit, scopes: selectable(currentSnapshot) };
  assert(isCommit(previous.commit) && isCommit(current.commit), "Invalid comparison commit");
  const result = { previousCommit: previous.commit, links: [], candidates: [] };
  const removed = [...previous.scopes.values()].filter((s) => !current.scopes.has(s.key));
  const added = [...current.scopes.values()].filter((s) => !previous.scopes.has(s.key));
  if (!removed.length || !added.length) return result;
  try {
    git(repo, "merge-base", "--is-ancestor", previous.commit, current.commit);
    relateChanges(repo, previous, current, removed, added, result);
  } catch (e) {
    if (typeof e.status !== "number" && !e.code) throw e;
    return { ...result, links: [], candidates: [], reason: "history-unavailable" };
  }
  return result;
}

function stageContinuity(directory, repo = process.cwd()) {
  const index = path.join(directory, "index.json");
  const manifest = JSON.parse(fs.readFileSync(index, "utf8"));
  assert(manifest.mode === "analysis" && manifest.schemaVersion === 1, "Expected official history");
  for (const branch of manifest.branches) {
    let previous;
    const entries = [...branch.reports].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    for (const entry of entries) {
      assert(/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.json$/.test(entry.file), "Invalid report path");
      const { analysis, scopes } = JSON.parse(
        fs.readFileSync(path.join(directory, entry.file), "utf8"),
      );
      assert(
        analysis.mode === "analysis" &&
          !analysis.demo &&
          analysis.branch === branch.name &&
          analysis.commit === entry.commit &&
          isCommit(analysis.commit),
        "Invalid continuity source",
      );
      const current = { analysis, scopes };
      delete entry.continuity;
      if (previous) entry.continuity = buildContinuity(previous, current, repo);
      previous = current;
    }
  }
  fs.writeFileSync(index, JSON.stringify(manifest) + "\n");
}

if (require.main === module) {
  assert(process.argv[2], "Pass the staging data directory");
  stageContinuity(process.argv[2], process.argv[3]);
}
module.exports = { buildContinuity, stageContinuity };
