/* eslint-disable @typescript-eslint/no-require-imports -- These scripts use CommonJS. */
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const ts = require("typescript");

const layers = ["_app", "_pages", "widgets", "features", "entities", "shared"];
const segments = new Set(["ui", "model", "api", "lib", "config"]);

function layerOf(file) {
  const parts = file.split("/");
  const rank = parts[0] === "src" ? layers.indexOf(parts[1]) : -1;
  return rank < 0 ? null : { name: parts[1], rank, parts: parts.slice(2) };
}

function sliceOf(file, files) {
  const layer = layerOf(file);
  if (!layer || ["_app", "shared"].includes(layer.name)) return null;
  const parts = file.split("/");
  for (let i = 2; i < parts.length - 1; i++) {
    if (segments.has(parts[i]) || parts[i] === "@x")
      return i > 2 ? parts.slice(0, i).join("/") : null;
    const root = parts.slice(0, i + 1).join("/");
    if (
      files.has(root + "/index.ts") ||
      files.has(root + "/index.tsx") ||
      files.has(root + "/index.server.ts") ||
      files.has(root + "/index.server.tsx")
    )
      return root;
  }
  return null;
}

function resolveImport(from, specifier, files) {
  let base;
  if (specifier.startsWith("@fsd/")) base = "src/" + specifier.slice(5);
  else if (specifier.startsWith("@/")) base = specifier.slice(2);
  else if (specifier.startsWith(".")) base = path.posix.join(path.posix.dirname(from), specifier);
  else return null;
  base = path.posix.normalize(base);
  const candidates = [
    base,
    ...[".ts", ".tsx", ".js", ".jsx", ".d.ts"].map((ext) => base + ext),
    ...["index.ts", "index.tsx", "index.server.ts", "index.server.tsx"].map(
      (name) => base + "/" + name,
    ),
  ];
  if (/\.[cm]?jsx?$/.test(base)) {
    const stem = base.replace(/\.[cm]?jsx?$/, "");
    candidates.push(stem + ".ts", stem + ".tsx");
  }
  return candidates.find((candidate) => files.has(candidate)) ?? null;
}

function check(files, entityExceptions = []) {
  const errors = [];
  const exceptions = new Set(
    entityExceptions
      .filter(
        (e) =>
          typeof e.reason === "string" &&
          e.reason.trim() &&
          typeof e.removalCondition === "string" &&
          e.removalCondition.trim(),
      )
      .map((e) => JSON.stringify([e.provider, e.consumer])),
  );
  for (const [file, source] of files) {
    const from = layerOf(file);
    const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
    const fromSlice = sliceOf(file, files);
    if (
      (fromSlice || from?.name === "shared" || from?.name === "_app") &&
      /^index(?:\.server)?\.tsx?$/.test(path.posix.basename(file)) &&
      (!fromSlice || path.posix.dirname(file) === fromSlice)
    ) {
      for (const statement of sf.statements) {
        if (ts.isExportDeclaration(statement) && !statement.exportClause)
          errors.push({
            file,
            line: sf.getLineAndCharacterOfPosition(statement.getStart(sf)).line + 1,
            rule: "wildcard-public-export",
            target: file,
          });
      }
    }
    function inspect(specifier, node) {
      const target = resolveImport(file, specifier, files);
      if (!target) {
        if (
          (specifier.startsWith("@fsd/") || (from && /^(?:@\/|\.)/.test(specifier))) &&
          !/\.(?:s?css|less|sass|svg|png|jpe?g|webp|gif|avif|ico|json|woff2?|ttf|otf|mp4|webm|wasm)$/i.test(
            specifier,
          )
        )
          report("unresolved-internal", specifier, node);
        return;
      }
      const to = layerOf(target);
      if (!to) {
        if (from) report("legacy-reverse", target, node);
        return;
      }
      if (from && to.rank < from.rank) report("upward", target, node);
      const toSlice = sliceOf(target, files);
      if (fromSlice && toSlice === fromSlice) {
        if (!specifier.startsWith(".")) report("same-slice-alias", target, node);
        if (
          /^index(?:\.server)?\.tsx?$/.test(path.posix.relative(fromSlice, target)) &&
          file !== target
        )
          report("self-public-entry", target, node);
      }
      if (from && fromSlice && toSlice && fromSlice !== toSlice && from.rank === to.rank) {
        const consumer = path.posix.basename(fromSlice);
        const cross = toSlice + "/@x/" + consumer;
        const permitted =
          from.name === "entities" &&
          (target === cross + ".ts" ||
            target === cross + ".tsx" ||
            target === cross + "/index.ts" ||
            target === cross + "/index.tsx") &&
          exceptions.has(JSON.stringify([toSlice, fromSlice]));
        if (!permitted) report("same-layer-slice", target, node);
      }
      if (toSlice && toSlice !== fromSlice) {
        const relative = path.posix.relative(toSlice, target);
        const publicIndex = /^index(?:\.server)?\.tsx?$/.test(relative);
        const cross =
          to.name === "entities" && /^@x\/[^/]+(?:\.tsx?|\/index\.tsx?)$/.test(relative);
        if (!publicIndex && !cross) report("private-slice-entry", target, node);
        if (
          cross &&
          (!fromSlice ||
            !exceptions.has(JSON.stringify([toSlice, fromSlice])) ||
            !relative.match(/^@x\/([^/.]+)/)?.[1] ||
            relative.match(/^@x\/([^/.]+)/)[1] !== path.posix.basename(fromSlice))
        )
          report("entity-exception", target, node);
      }
      if (["shared", "_app"].includes(to.name) && from?.name !== to.name) {
        const relative = target.slice(("src/" + to.name + "/").length);
        if (relative.split("/").length > 2 && !/^.+\/index(?:\.server)?\.tsx?$/.test(relative))
          report(to.name === "shared" ? "private-shared-entry" : "private-app-entry", target, node);
      }
    }
    function report(rule, target, node) {
      errors.push({
        file,
        line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
        rule,
        target,
      });
    }
    function visit(node) {
      if (
        (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
        node.moduleSpecifier &&
        ts.isStringLiteralLike(node.moduleSpecifier)
      )
        inspect(node.moduleSpecifier.text, node);
      if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteralLike(node.argument.literal)
      )
        inspect(node.argument.literal.text, node);
      if (
        ts.isCallExpression(node) &&
        node.arguments.length === 1 &&
        ts.isStringLiteralLike(node.arguments[0]) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === "require"))
      )
        inspect(node.arguments[0].text, node);
      ts.forEachChild(node, visit);
    }
    visit(sf);
  }
  return errors;
}

function checkout(root) {
  const list = execFileSync(
    "git",
    ["-C", root, "ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { maxBuffer: 32 * 1024 * 1024 },
  )
    .toString()
    .split("\0")
    .filter(Boolean);
  return new Map(
    list
      .filter((file) => /\.[cm]?[jt]sx?$/.test(file) && fs.existsSync(path.join(root, file)))
      .map((file) => [file, fs.readFileSync(path.join(root, file), "utf8")]),
  );
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== "--exceptions"))
    throw new Error("Usage: node scripts/migration/check-fsd.cjs [--exceptions <json-file>]");
  const exceptions = args.length ? JSON.parse(fs.readFileSync(args[1], "utf8")) : [];
  if (!Array.isArray(exceptions)) throw new Error("Exceptions must be an array.");
  const errors = check(checkout(path.resolve(__dirname, "../..")), exceptions);
  for (const error of errors)
    console.log(error.file + ":" + error.line + " " + error.rule + " " + error.target);
  console.log("FSD dependency findings: " + errors.length);
  if (errors.length) process.exitCode = 1;
}

module.exports = { check, checkout };
