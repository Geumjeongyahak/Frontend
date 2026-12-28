// Run from the viewer with the repository's locked lint tools installed.
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { ESLint } = require("eslint");
const hooks = require("eslint-plugin-react-hooks");
const prettier = require("prettier");
async function audit() {
  const files = ts.sys.readDirectory("dashboard/src", [".ts", ".tsx"]);
  const lint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        files: ["**/*.ts", "**/*.tsx"],
        languageOptions: { parser: require("@typescript-eslint/parser") },
        plugins: { "react-hooks": hooks },
        rules: { ...hooks.configs.recommended.rules, complexity: ["warn", 10] },
      },
    ],
  });
  const messages = (await lint.lintFiles(files)).flatMap((r) =>
    r.messages.map(
      (m) =>
        path.basename(r.filePath) + " L" + m.line + " " + m.ruleId + " " + m.message.split("\n")[0],
    ),
  );
  const graph = new Map(),
    blocks = new Map(),
    repeated = new Set(),
    format = [];
  let lines = 0;
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8");
    if (
      !(await prettier.check(text.replaceAll("\r\n", "\n"), {
        ...(await prettier.resolveConfig(file)),
        filepath: file,
      }))
    )
      format.push(file);
    const rows = text.trimEnd().split(/\r?\n/);
    lines += rows.length;
    for (let i = 0; i + 10 <= rows.length; i++) {
      const block = rows.slice(i, i + 10).join("\n");
      if (block.trim().length < 120) continue;
      if (blocks.has(block)) repeated.add(block);
      blocks.set(block, file);
    }
    const deps = [];
    for (const stmt of ts.createSourceFile(file, text, 99, true).statements) {
      if (
        !(ts.isImportDeclaration(stmt) || ts.isExportDeclaration(stmt)) ||
        !stmt.moduleSpecifier ||
        stmt.importClause?.isTypeOnly ||
        stmt.isTypeOnly
      )
        continue;
      const dep = ts.resolveModuleName(
        stmt.moduleSpecifier.text,
        file,
        { moduleResolution: ts.ModuleResolutionKind.Bundler },
        ts.sys,
      ).resolvedModule;
      if (dep && !dep.isExternalLibraryImport) deps.push(path.resolve(dep.resolvedFileName));
    }
    graph.set(path.resolve(file), deps);
  }
  const visited = new Set(),
    cycles = [];
  function visit(f, stack = []) {
    if (stack.includes(f)) {
      cycles.push([...stack, f].map((x) => path.basename(x)).join(" → "));
      return;
    }
    if (visited.has(f)) return;
    visited.add(f);
    for (const d of graph.get(f) || []) visit(d, [...stack, f]);
  }
  for (const f of graph.keys()) visit(f);
  console.log("### Viewer diagnostics", {
    files: files.length,
    lines,
    cycles,
    repeatedTenLineWindows: repeated.size,
    format,
    findings: messages.length,
  });
  console.log(messages.map((x) => "- " + x).join("\n"));
}
audit().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
