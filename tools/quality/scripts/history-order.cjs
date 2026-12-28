const { createHash } = require("node:crypto");

// Report paths stay immutable even if a late create/delete event splits a generation.
const branchId = (name, start) =>
  createHash("sha256")
    .update(start ? name + "\0" + start : name)
    .digest("hex");
const time = (x) => Date.parse(x.date);
function observe(data, event) {
  const events = (data.lifecycle ??= []);
  if (
    events.some(
      (x) =>
        x.branch === event.branch &&
        x.kind === event.kind &&
        x.date === event.date &&
        x.commit === event.commit,
    )
  )
    return;
  events.push(event);
  events.sort(
    (a, b) =>
      time(a) - time(b) ||
      a.branch.localeCompare(b.branch) ||
      a.kind.localeCompare(b.kind) ||
      (a.commit || "").localeCompare(b.commit || ""),
  );
}

function order(reports) {
  reports.sort((a, b) => time(a) - time(b) || a.pr - b.pr);
  for (const row of reports) delete row.orderUncertain;
  for (let i = 0; i < reports.length; ) {
    let end = i + 1;
    while (end < reports.length && time(reports[end]) === time(reports[i])) end++;
    if (end - i > 1) {
      const tied = reports.slice(i, end);
      const chain = tied.filter((r) => !tied.some((other) => other.commit === r.parent));
      const hasRoot = chain.length === 1;
      if (hasRoot) {
        while (chain.length < tied.length) {
          const next = tied.filter((r) => r.parent === chain.at(-1).commit && !chain.includes(r));
          if (next.length !== 1) break;
          chain.push(next[0]);
        }
      }
      if (hasRoot && chain.length === tied.length) reports.splice(i, tied.length, ...chain);
      else for (const r of tied) r.orderUncertain = true;
    }
    i = end;
  }
}

// Rebuild from observations rather than mutating the most recently finished run.
// A deletion can arrive before its branch's first successful measurement.
function rebuild(data) {
  // Older manifests only recorded the latest branch status. Seed observations
  // once so an unrelated metadata refresh cannot silently reopen a closed branch.
  for (const b of data.branches) {
    if (b.generation || !b.closedAt) continue;
    if (b.status === "deleted") observe(data, { kind: "delete", branch: b.name, date: b.closedAt });
    if (b.status === "merged")
      observe(data, {
        kind: "merge",
        branch: b.name,
        date: b.closedAt,
        into: b.mergedInto,
        commit: b.mergeCommit,
      });
  }
  const names = [...new Set(data.branches.map((b) => b.name))].sort((a, b) =>
    a === b ? 0 : a === "dev" ? -1 : b === "dev" ? 1 : a.localeCompare(b),
  );
  const branches = [];
  for (const name of names) {
    const old = data.branches.filter((b) => b.name === name);
    const reports = old.flatMap((b) => b.reports);
    order(reports);
    const events = (data.lifecycle ?? []).filter((e) => e.branch === name);
    const generations = new Map();
    for (const r of reports) {
      const last = events.findLast(
        (e) =>
          (e.kind === "create" && time(e) <= time(r)) || (e.kind === "delete" && time(e) < time(r)),
      );
      const start = last ? last.kind + "@" + last.date : "";
      if (!generations.has(start)) generations.set(start, { last, reports: [] });
      generations.get(start).reports.push(r);
    }
    let generation = 0;
    for (const [start, group] of generations) {
      const first = group.reports[0];
      const latest = group.reports.at(-1);
      const stop = events.find(
        (e) =>
          (e.kind === "delete" && time(e) >= time(first)) ||
          (e.kind === "create" && time(e) > time(first)),
      );
      const merged = events.findLast(
        (e) => e.kind === "merge" && time(e) >= time(first) && (!stop || time(e) <= time(stop)),
      );
      const id = branchId(name, start);
      const b = {
        name,
        id,
        generation: ++generation,
        firstMergeAt: first.date,
        firstMeasuredAt: first.measuredAt,
        reports: group.reports,
        status: "active",
      };
      if (group.last?.kind === "create") b.creationObservedAt = group.last.date;
      if (stop) {
        b.status = "deleted";
        b.closedAt = stop.date;
        if (stop.kind === "delete") b.deletedAt = stop.date;
      }
      if (merged) {
        b.mergeCommit = merged.commit;
        b.mergedInto = merged.into;
        b.mergedAt = merged.date;
        if (time(merged) >= time(latest)) {
          b.status = "merged";
          b.closedAt = merged.date;
        }
      }
      for (let i = 0; i < group.reports.length; i++) {
        const row = group.reports[i],
          prev = group.reports[i - 1];
        const gap = (data.gaps || []).some(
          (g) =>
            g.branch === name &&
            time(g) <= time(row) &&
            (!prev || time(g) >= time(prev)) &&
            (!group.last || time(g) >= time(group.last)),
        );
        if (gap) row.gapBefore = true;
        else delete row.gapBefore;
      }
      branches.push(b);
    }
  }
  data.branches = branches;
}
module.exports = { branchId, observe, order, rebuild };
