const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { isDeepStrictEqual } = require("node:util");
const { inScope } = require("./scope.cjs");
const { rebuild, observe } = require("./history-order.cjs");

function run(command, ...args) {
  return execFileSync(command, args, {
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
  });
}
const api = (...args) => JSON.parse(run("gh", "api", ...args));
function git(...args) {
  return run("git", ...args);
}
function changeCounts(diff) {
  const files = diff.split("\0");
  const result = { added: 0, modified: 0, deleted: 0, renamed: 0, total: 0, measured: 0 };
  for (let i = 0; i < files.length && files[i]; ) {
    const status = files[i++][0];
    assert("ADMRT".includes(status));
    const before = files[i++],
      after = status === "R" ? files[i++] : before;
    assert(before && after);
    result[{ A: "added", M: "modified", T: "modified", D: "deleted", R: "renamed" }[status]]++;
    result.total++;
    if (inScope(before) || inScope(after)) result.measured++;
  }
  return result;
}

function changeInfo(commit) {
  assert.match(commit, /^[0-9a-f]{40}$/);
  const parent = git("rev-parse", "--verify", commit + "^1").trim();
  const diff = git(
    "diff",
    "--no-ext-diff",
    "--name-status",
    "--find-renames",
    "-z",
    parent,
    commit,
    "--",
  );
  return { parent, changes: changeCounts(diff) };
}

// Only query reviewed fields, never bodies, comments or user profiles.
function metadata(repository, numbers) {
  const [owner, name] = repository.split("/");
  const fields = numbers.map((n) => {
    assert(Number.isSafeInteger(n) && n > 0);
    return (
      "pr" +
      n +
      ":pullRequest(number:" +
      n +
      ") {number merged title changedFiles mergeCommit{oid} " +
      "labels(first:100){nodes{name} pageInfo{hasNextPage}} milestone{title} " +
      "closingIssuesReferences(first:100){nodes{number repository{nameWithOwner}} pageInfo{hasNextPage}} " +
      "timelineItems(last:1,itemTypes:[RENAMED_TITLE_EVENT]){nodes{... on RenamedTitleEvent{createdAt currentTitle}}}}"
    );
  });
  const query =
    "query($owner:String!,$name:String!){repository(owner:$owner,name:$name){" +
    fields.join("\n") +
    "}}";
  return Object.values(
    api("graphql", "-f", "query=" + query, "-f", "owner=" + owner, "-f", "name=" + name).data
      .repository,
  );
}

function refresh(row, pr, repository, now) {
  assert(
    pr?.merged &&
      pr.number === row.pr &&
      pr.mergeCommit?.oid === row.commit &&
      typeof pr.title === "string",
  );
  const renamed = pr.timelineItems.nodes.at(-1);
  if (
    row.titleUpdatedAt &&
    renamed &&
    Date.parse(renamed.createdAt) < Date.parse(row.titleUpdatedAt)
  )
    return false;
  const values = {
    originalTitle: row.originalTitle ?? row.title,
    title: pr.title,
    labels: pr.labels.nodes.map((l) => l.name).sort(),
    milestone: pr.milestone?.title ?? null,
    issues: pr.closingIssuesReferences.nodes
      .filter((n) => n.repository?.nameWithOwner === repository)
      .map((n) => n.number)
      .sort((a, b) => a - b),
    metadataPartial:
      pr.labels.pageInfo.hasNextPage || pr.closingIssuesReferences.pageInfo.hasNextPage,
    titleUpdatedAt: renamed?.currentTitle === pr.title ? renamed.createdAt : undefined,
    prTotal: pr.changedFiles,
  };
  if (row.changes) row.changes.prTotal = pr.changedFiles;
  if (Object.entries(values).every(([k, v]) => isDeepStrictEqual(row[k], v))) return false;
  Object.assign(row, values, { metadataCheckedAt: now });
  return true;
}

function mergedSince(repo, baseline) {
  const merged = [];
  for (let page = 1; ; page++) {
    const pulls = api(
      "repos/" + repo + "/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=" + page,
    );
    for (const p of pulls) {
      if (!p.merged_at || Date.parse(p.merged_at) < Date.parse(baseline)) continue;
      if (p.base.ref !== "dev" && !p.base.ref.startsWith("migration/")) continue;
      if (!/^[a-f0-9]{40}$/.test(p.merge_commit_sha)) continue;
      merged.push({
        branch: p.base.ref,
        commit: p.merge_commit_sha,
        pr: p.number,
        date: p.merged_at,
        head: p.head.repo?.full_name === repo ? p.head.ref : undefined,
      });
    }
    if (pulls.length < 100 || Date.parse(pulls.at(-1).updated_at) < Date.parse(baseline)) break;
  }
  return merged;
}

function locateRun(repo, entry) {
  const runs = api(
    "repos/" +
      repo +
      "/actions/workflows/quality-history.yml/runs?event=push&head_sha=" +
      entry.commit +
      "&per_page=100",
  ).workflow_runs;
  const run = runs.find(
    (r) => r.head_sha === entry.commit && r.head_branch === entry.branch && r.event === "push",
  );
  if (!run) return { status: "missing" };
  return {
    status:
      run.status !== "completed" ? "pending" : run.conclusion === "success" ? "missing" : "failed",
    runId: String(run.id),
  };
}

function reconcile(data, pulls, resolve) {
  const gaps = [];
  const seen = new Set();
  for (const p of pulls) {
    if (seen.has(p.pr)) continue;
    seen.add(p.pr);
    if (p.head?.startsWith("migration/") && p.head !== p.branch)
      observe(data, {
        kind: "merge",
        branch: p.head,
        into: p.branch,
        commit: p.commit,
        date: p.date,
      });
    if (
      data.branches.some((b) => b.name === p.branch && b.reports.some((r) => r.commit === p.commit))
    )
      continue;
    const { branch, commit, pr, date } = p;
    const status = resolve(p);
    if (
      status.status === "pending" &&
      data.gaps?.some((g) => g.runId === status.runId && g.status === "failed")
    )
      status.status = "failed";
    gaps.push({ branch, commit, pr, date, ...status });
  }
  data.gaps = gaps.sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.pr - b.pr);
}

// The read-only recovery path never reruns a workflow or substitutes a newer checkout.
// Only the completed dev push matching an actual merged PR may supply a lost artifact.
function recover(root, repo, gap) {
  if (gap.branch !== "dev" || !/^\d+$/.test(gap.runId) || gap.status === "pending") return false;
  const base = "repos/" + repo;
  const info = api(base + "/actions/runs/" + gap.runId);
  if (
    info.event !== "push" ||
    info.status !== "completed" ||
    info.head_sha !== gap.commit ||
    info.head_branch !== "dev" ||
    info.path !== ".github/workflows/quality-history.yml" ||
    info.head_repository?.full_name !== repo
  )
    return false;
  const pr = api(base + "/pulls/" + gap.pr);
  if (
    !pr.merged ||
    pr.base.ref !== gap.branch ||
    pr.merge_commit_sha !== gap.commit ||
    pr.merged_at !== gap.date
  )
    return false;
  const name = "measurement-" + gap.runId + "-" + info.run_attempt;
  const files = api(base + "/actions/runs/" + gap.runId + "/artifacts?name=" + name);
  if (
    !files.artifacts.some(
      (a) => !a.expired && a.name === name && a.workflow_run?.head_sha === gap.commit,
    )
  )
    return false;
  const temp = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "quality-recovery-"));
  try {
    run("gh", "run", "download", gap.runId, "--repo", repo, "--name", name, "--dir", temp);
    const snapshot = JSON.parse(
      fs.readFileSync(path.join(temp, "analysis/dashboard-snapshot.json"), "utf8"),
    );
    const event = {
      ...gap,
      recoveredAt: new Date().toISOString(),
      title: pr.title,
      head: pr.head.ref,
      closed: pr.head.repo?.full_name === repo,
      run: gap.runId,
    };
    return require("./history.cjs").record(root, event, snapshot, path.join(temp, "browser"));
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function sync(root, options) {
  const { repo, id, number, now } = options;
  const index = path.join(root, "index.json");
  if (!fs.existsSync(index)) return;
  const data = JSON.parse(fs.readFileSync(index, "utf8"));
  assert(data.schemaVersion === 1 && data.mode === "analysis" && data.baseline);
  assert(/^\d+$/.test(id) && /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i.test(repo));
  if (data.repository) assert.equal(data.repository.id, id);
  const failed = [];
  const attempt = (label, fn) => {
    try {
      return fn();
    } catch {
      failed.push(label);
      console.warn(
        "::warning::Quality history metadata unavailable for " +
          label +
          "; retaining previous data",
      );
    }
  };
  if (!number) {
    attempt("merged PR reconciliation", () => {
      const baseline = data.branches
        .flatMap((b) => b.reports)
        .find((r) => r.commit === data.baseline);
      assert(baseline);
      reconcile(data, mergedSince(repo, baseline.date), (p) => locateRun(repo, p));
    });
    if (options.recover) {
      for (const gap of data.gaps || []) {
        const restored = attempt("recovery #" + gap.pr, () => recover(root, repo, gap));
        if (restored) {
          const saved = JSON.parse(fs.readFileSync(index, "utf8"));
          data.branches = saved.branches;
          data.gaps = data.gaps.filter((g) => g !== gap);
        }
      }
    }
  }
  const selected = data.branches
    .flatMap((b) => b.reports)
    .filter((r) => !number || r.pr === number);
  if (!selected.length) return;
  data.repository = { id, name: repo };
  for (let i = 0; i < selected.length; i += 20) {
    const batch = selected.slice(i, i + 20);
    const pulls = attempt("PR batch " + (i / 20 + 1), () =>
      metadata(
        repo,
        batch.map((r) => r.pr),
      ),
    );
    if (!pulls) continue;
    for (const r of batch) {
      if (
        !r.runId &&
        /^branches\/[a-f0-9]{64}\/reports\/[a-f0-9]{40}\.json$/.test(r.file) &&
        fs.existsSync(path.join(root, r.file))
      )
        attempt("run #" + r.pr, () => {
          const { analysis } = JSON.parse(fs.readFileSync(path.join(root, r.file), "utf8"));
          assert(analysis.commit === r.commit && analysis.mode === "analysis");
          r.runId = analysis.runId;
          r.measuredAt = analysis.measuredAt;
        });
      if (!r.changes)
        attempt("change counts #" + r.pr, () => Object.assign(r, changeInfo(r.commit)));
      attempt("PR #" + r.pr, () =>
        refresh(
          r,
          pulls.find((p) => p?.number === r.pr),
          repo,
          now,
        ),
      );
    }
  }
  if (failed.length) data.metadataStale = true;
  else if (!number) delete data.metadataStale;
  rebuild(data);
  fs.writeFileSync(index, JSON.stringify(data, null, 2) + "\n");
  const summary =
    "Checked " +
    selected.length +
    " PRs at " +
    now +
    "; " +
    failed.length +
    " lookup failures, " +
    (data.gaps || []).length +
    " unrecorded merges.";
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY)
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
}

if (require.main === module) {
  const env = process.env;
  sync(process.argv[2], {
    repo: env.GITHUB_REPOSITORY,
    id: env.GITHUB_REPOSITORY_ID,
    recover: ["schedule", "workflow_dispatch"].includes(env.GITHUB_EVENT_NAME),
    number: env.EDITED_PR ? Number(env.EDITED_PR) : null,
    now: new Date().toISOString(),
  });
}
module.exports = {
  sync,
  recover,
  changeCounts,
  changeInfo,
  refresh,
  reconcile,
  metadata,
  mergedSince,
  locateRun,
};
