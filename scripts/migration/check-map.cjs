/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const { execFileSync } = require("node:child_process");

const path = require("node:path");
/* eslint-enable @typescript-eslint/no-require-imports */
const root = path.resolve(__dirname, "../..");

function validate(map, matrix, original, current) {
  const issues = [];
  const ids = new Set(matrix.businesses.map((b) => b.id));
  if (map.baseline !== matrix.baseline) issues.push("baseline mismatch");
  for (const id of ids) if (!map.businesses[id]) issues.push("missing " + id);
  for (const [id, item] of Object.entries(map.businesses)) {
    if (!ids.has(id)) issues.push("unknown " + id);
    for (const key of ["legacy", "targets", "actual"]) {
      const files = item[key];
      if (
        !Array.isArray(files) ||
        (key !== "actual" && !files.length) ||
        new Set(files).size !== files.length
      ) {
        issues.push(id + " invalid " + key);
        continue;
      }
      for (const file of files) {
        if (key === "legacy" && !original.has(file)) issues.push(id + " missing original " + file);
        if (
          key === "targets" &&
          !/^src\/(?:_pages|widgets|features|entities|shared|_app)(?:\/[a-z0-9-]+)+$/.test(file)
        )
          issues.push(id + " invalid target " + file);
        if (
          key === "actual" &&
          (!current.has(file) || !item.targets?.some((t) => file.startsWith(t + "/")))
        )
          issues.push(id + " invalid implementation " + file);
      }
    }
    if (!["planned", "in_progress", "migrated"].includes(item.status))
      issues.push(id + " invalid status");
    if (item.status === "planned" && item.actual?.length)
      issues.push(id + " unexpected implementation");
    if (item.status === "migrated" && (!item.actual?.length || !item.decisions?.length))
      issues.push(id + " incomplete migration");
    if (
      !Array.isArray(item.decisions) ||
      item.decisions.some((d) => !d.reason?.trim() || !d.task?.trim())
    )
      issues.push(id + " missing decision evidence");
  }
  return issues;
}
if (require.main === module) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS JSON fixture
  const map = require("../../docs/migration/migration-map.json");
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- CommonJS JSON fixture
  const matrix = require("../../docs/migration/verification-matrix.json");
  if (!/^[0-9a-f]{40}$/.test(matrix.baseline)) throw new Error("Invalid baseline SHA");
  const gitFiles = (...args) =>
    new Set(execFileSync("git", args, { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean));
  const errors = validate(
    map,
    matrix,
    gitFiles("ls-tree", "-rz", "--name-only", matrix.baseline),
    gitFiles("ls-files", "-z"),
  );
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else
    console.log(
      "Validated migration sources and destinations for " +
        matrix.businesses.length +
        " businesses.",
    );
}
module.exports = { validate };
