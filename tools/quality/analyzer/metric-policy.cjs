const fs = require("node:fs");
const { createHash } = require("node:crypto");
const path = require("node:path");
const metrics = require("../viewer/dashboard/src/metrics.json");
function digest(input) {
  return createHash("sha256").update(input).digest("hex");
}
function definition() {
  const targets = {},
    formulas = {},
    configs = {};
  const configFiles = {
    lint: "eslint.config.mjs",
    lintWarnings: "eslint.config.mjs",
    coverage: "tools/quality/vitest.quality.config.ts",
    typeErrors: "tsconfig.json",
    unused: "tools/quality/config/knip.json",
    dup: "tools/quality/scripts/sonar-ci.sh",
  };
  const root = path.resolve(__dirname, "../../..");
  const content = (file) =>
    fs.readFileSync(path.resolve(root, file), "utf8").replaceAll("\r\n", "\n");
  const selection = content("tools/quality/config/scope.json");
  for (const [key, { target, warn, direction, formula }] of Object.entries(metrics)) {
    targets[key] = { target, warn, direction };
    formulas[key] = digest(JSON.stringify(formula));
    const file =
      configFiles[key] ??
      ([
        "cycles",
        "density",
        "avgFanout",
        "coupling",
        "modularity",
        "instability",
        "fanout",
        "fanin",
      ].includes(key)
        ? "tools/quality/config/dependency-cruiser.cjs"
        : null);
    configs[key] = digest(selection + (file ? content(file) : ""));
  }
  const id = digest(JSON.stringify({ targets, formulas, configs }));
  return { id, targets, formulas, configs };
}
module.exports = { definition };
