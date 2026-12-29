/* eslint-disable @typescript-eslint/no-require-imports -- These scripts use CommonJS. */
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const ts = require("typescript");

const BASELINE = "f91ea9b9aba255fe2451c38a3dacd2e613d5daca";
const testFile = /\.(test|spec)\.[cm]?[jt]sx?$/;
const setupFile = /(^|\/)(setup|setupTests|vitest\.setup|jest\.setup)\.[cm]?[jt]sx?$/;

function git(root, args) {
  return execFileSync("git", ["-C", root, ...args], { maxBuffer: 64 * 1024 * 1024 });
}

function baselineSources(root, ref = BASELINE) {
  const entries = git(root, ["ls-tree", "-rz", ref])
    .toString()
    .split("\0")
    .filter(Boolean)
    .map((entry) => {
      const [meta, file] = entry.split("\t");
      return { file, hash: meta.split(" ")[2] };
    })
    .filter(({ file }) => testFile.test(file) && !setupFile.test(file));
  const batch = spawnSync("git", ["-C", root, "cat-file", "--batch"], {
    input: entries.map(({ hash }) => hash).join("\n") + "\n",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (batch.status !== 0) throw new Error(batch.stderr?.toString() || "git cat-file failed");
  const inventory = new Map();
  let offset = 0;
  for (const { file } of entries) {
    const newline = batch.stdout.indexOf(10, offset);
    const size = Number(batch.stdout.subarray(offset, newline).toString().split(" ")[2]);
    if (newline < 0 || !Number.isSafeInteger(size)) throw new Error("Invalid git blob: " + file);
    const start = newline + 1;
    inventory.set(file, batch.stdout.subarray(start, start + size).toString());
    offset = start + size + 1;
  }
  return inventory;
}

function baselineInventory(root, ref = BASELINE) {
  return new Map(
    [...baselineSources(root, ref)].map(([file, source]) => [file, cases(file, source)]),
  );
}

function checkoutInventory(root) {
  const files = git(root, ["ls-files", "--cached", "--others", "--exclude-standard", "-z"])
    .toString()
    .split("\0")
    .filter(Boolean);
  return new Map(
    files
      .filter((file) => testFile.test(file) && !setupFile.test(file) && safeFile(root, file))
      .map((file) => [file, cases(file, fs.readFileSync(path.join(root, file), "utf8"))]),
  );
}

function cases(file, source) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const names = new Map();
  const roots = new Map([
    ["it", "it"],
    ["test", "test"],
    ["describe", "describe"],
  ]);
  for (const statement of sf.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      !["vitest", "@playwright/test", "@jest/globals", "node:test"].includes(
        statement.moduleSpecifier.text,
      )
    )
      continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      for (const item of bindings.elements) {
        const imported = (item.propertyName ?? item.name).text;
        if (["it", "test", "describe"].includes(imported)) roots.set(item.name.text, imported);
      }
    }
  }
  function callee(expr) {
    if (ts.isIdentifier(expr)) return { root: roots.get(expr.text), modifiers: [] };
    if (ts.isPropertyAccessExpression(expr)) {
      const base = callee(expr.expression);
      return { root: base.root, modifiers: [...base.modifiers, expr.name.text] };
    }
    if (ts.isCallExpression(expr)) return callee(expr.expression);
    if (ts.isTaggedTemplateExpression(expr)) return callee(expr.tag);
    return { modifiers: [] };
  }
  function visit(node, suites, disabled) {
    if (ts.isCallExpression(node)) {
      const { root, modifiers } = callee(node.expression);
      const callback = node.arguments.find(
        (arg) => ts.isArrowFunction(arg) || ts.isFunctionExpression(arg),
      );
      const title = node.arguments[0];
      const declaration = modifiers.every((modifier) =>
        [
          "only",
          "skip",
          "todo",
          "each",
          "fixme",
          "concurrent",
          "serial",
          "parallel",
          "describe",
        ].includes(modifier),
      );
      if (root && declaration && title && (callback || modifiers.includes("todo"))) {
        const label = ts.isStringLiteralLike(title) ? title.text : title.getText(sf);
        const suite = root === "describe" || modifiers.includes("describe");
        const inactive =
          disabled || modifiers.some((m) => ["skip", "todo", "fixme", "only"].includes(m));
        if (suite && callback) {
          visit(callback.body, [...suites, label], inactive);
          return;
        }
        if (!suite && !inactive) {
          const key = JSON.stringify([...suites, label]);
          names.set(key, (names.get(key) ?? 0) + 1);
          return;
        }
        if (!suite) return;
      }
    }
    ts.forEachChild(node, (child) => visit(child, suites, disabled));
  }
  visit(sf, [], false);
  return names;
}

function safeFile(root, file) {
  if (
    typeof file !== "string" ||
    !file ||
    file.includes("\\") ||
    path.posix.isAbsolute(file) ||
    file.split("/").some((part) => !part || part === "." || part === "..")
  )
    return false;
  const full = path.join(root, file);
  try {
    const realRoot = fs.realpathSync(root);
    const real = fs.realpathSync(full);
    const relative = path.relative(realRoot, real);
    return (
      relative !== "" &&
      !relative.startsWith(".." + path.sep) &&
      relative !== ".." &&
      !path.isAbsolute(relative) &&
      fs.statSync(real).isFile()
    );
  } catch {
    return false;
  }
}

function compare(root, baseline, migrations = {}) {
  const errors = [];
  const moves = new Map();
  const removals = new Set();
  const targets = new Set();
  function validEvidence(entry) {
    return (
      typeof entry.reason === "string" &&
      entry.reason.trim() &&
      typeof entry.evidence === "string" &&
      entry.evidence.endsWith(".md") &&
      safeFile(root, entry.evidence) &&
      fs.readFileSync(path.join(root, entry.evidence), "utf8").trim()
    );
  }
  for (const entry of migrations.files ?? []) {
    if (
      !baseline.has(entry.from) ||
      !testFile.test(entry.to ?? "") ||
      !safeFile(root, entry.to) ||
      !validEvidence(entry) ||
      moves.has(entry.from) ||
      targets.has(entry.to) ||
      (baseline.has(entry.to) && entry.to !== entry.from)
    ) {
      errors.push("invalid file migration: " + String(entry.from));
      continue;
    }
    moves.set(entry.from, entry.to);
    targets.add(entry.to);
  }
  for (const entry of migrations.cases ?? []) {
    if (!baseline.get(entry.path)?.has(entry.name) || !validEvidence(entry)) {
      errors.push("invalid case migration: " + String(entry.path));
      continue;
    }
    removals.add(JSON.stringify([entry.path, entry.name]));
  }
  for (const [file, original] of baseline) {
    const target = moves.get(file) ?? file;
    if (!safeFile(root, target)) {
      errors.push("missing test file: " + file);
      continue;
    }
    const current = cases(target, fs.readFileSync(path.join(root, target), "utf8"));
    for (const [name, count] of original) {
      if ((current.get(name) ?? 0) < count && !removals.has(JSON.stringify([file, name]))) {
        errors.push("missing test case: " + file + " " + name);
      }
    }
  }
  return errors;
}

if (require.main === module) {
  const root = path.resolve(__dirname, "../..");
  const manifest = path.join(root, "docs/migration/test-migrations.json");
  const migrations = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest, "utf8")) : {};
  const baseline = baselineInventory(root);
  const current = checkoutInventory(root);
  const errors = compare(root, baseline, migrations);
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
  } else {
    console.log(
      "Validated " +
        baseline.size +
        " baseline test files against " +
        current.size +
        " checkout test files.",
    );
  }
}

module.exports = {
  BASELINE,
  baselineSources,
  baselineInventory,
  checkoutInventory,
  cases,
  compare,
  safeFile,
};
