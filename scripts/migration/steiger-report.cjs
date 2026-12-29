/* eslint-disable @typescript-eslint/no-require-imports -- This script uses CommonJS. */
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const analyzer = path.resolve(__dirname, "../../tools/quality/analyzer");
const config = path.join(analyzer, "steiger.config.mjs");
const cli = path.join(analyzer, "node_modules/steiger/dist/cli.mjs");

function run(root) {
  const src = path.join(root, "src");
  const files = fs.existsSync(src)
    ? fs.readdirSync(src, { recursive: true, withFileTypes: true })
    : [];
  const layers = new Set(["_app", "_pages", "widgets", "features", "entities", "shared"]);
  const sourceCount = files.filter((entry) => {
    if (!entry.isFile() || !/\.[cm]?[jt]sx?$/.test(entry.name)) return false;
    const layer = path.relative(src, entry.parentPath).split(path.sep)[0];
    return layers.has(layer);
  }).length;
  if (!sourceCount) return { status: "NOT RUN", reason: "No FSD source files", sourceCount };

  const result = spawnSync(process.execPath, [cli, src, "--config", config, "--reporter", "json"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120000,
  });
  if (result.error || result.signal || ![0, 1].includes(result.status)) {
    throw new Error(
      "Steiger execution failed: " + (result.error?.message ?? result.stderr ?? result.signal),
    );
  }
  let diagnostics;
  try {
    diagnostics = JSON.parse(result.stdout);
  } catch {
    throw new Error("Steiger did not return JSON: " + result.stderr);
  }
  if (!Array.isArray(diagnostics)) throw new Error("Unexpected Steiger report shape");
  const relativePath = (file) => path.relative(root, file).split(path.sep).join("/");
  diagnostics = diagnostics.map((diagnostic) => ({
    ...diagnostic,
    location: { ...diagnostic.location, path: relativePath(diagnostic.location.path) },
    ...(diagnostic.fixes && {
      fixes: diagnostic.fixes.map((fix) => ({
        ...fix,
        ...(fix.path && { path: relativePath(fix.path) }),
      })),
    }),
  }));
  return { status: result.status === 0 ? "PASS" : "FAIL", sourceCount, diagnostics };
}

if (require.main === module) {
  const root = path.resolve(__dirname, "../..");
  const output = path.join(root, ".quality-results/steiger.json");
  try {
    const report = run(root);
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(output, JSON.stringify(report, null, 2) + "\n");
    console.log("Steiger: " + report.status + " (" + output + ")");
  } catch (error) {
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.writeFileSync(
      output,
      JSON.stringify({ status: "ERROR", reason: "Steiger execution failed" }, null, 2) + "\n",
    );
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { run };
