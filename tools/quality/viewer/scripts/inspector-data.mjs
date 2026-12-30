import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve, relative, isAbsolute, posix } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import ts from "typescript";

const unavailable = () => ({ status: "unavailable", screens: [] });
const sha = (s) => typeof s === "string" && /^[a-f0-9]{40}$/.test(s);
const id = (s) => typeof s === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(s);
const label = (s) =>
  typeof s === "string" && s.length > 0 && s.length <= 200 && !/[\r\n<>]/.test(s);
const integer = (n) => Number.isSafeInteger(n) && n >= 0;
const sourcePath = (s) =>
  typeof s === "string" &&
  /^(?:app|components|api|hooks|lib|utils|types|pwa|config|styles|src)\/[\w()./[\]-]+\.(?:tsx?|jsx?)$/.test(
    s,
  ) &&
  !s.split("/").includes("..");
const imagePath = (s) =>
  typeof s === "string" && /^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.png$/.test(s);
const git = (root, args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    maxBuffer: 8 * 1024 * 1024,
  });

function resolveImport(from, spec, tracked) {
  const base = spec.startsWith("@fsd/")
    ? "src/" + spec.slice(5)
    : spec.startsWith("@/")
      ? spec.slice(2)
      : spec.startsWith(".")
        ? posix.normalize(posix.join(posix.dirname(from), spec))
        : null;
  if (!base || base.startsWith("../")) return null;
  return (
    [base, base + ".ts", base + ".tsx", base + "/index.ts", base + "/index.tsx"].find(
      (p) => tracked.has(p) && sourcePath(p),
    ) ?? null
  );
}

// Only explicit value imports and named exports are followed. Ambiguity, shadowing,
// unsupported exports and cycles leave the declaration unverified.
function functionEvidence(root, revision, tracked) {
  const cache = new Map();
  function parse(file) {
    if (!cache.has(file)) {
      const content = git(root, ["show", revision + ":" + file]);
      const ast = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
      if (ast.parseDiagnostics.length) throw Error();
      cache.set(file, ast);
    }
    return cache.get(file);
  }
  function exported(file, name, seen = new Set()) {
    const key = file + ":" + name;
    if (seen.has(key)) throw Error();
    const next = new Set(seen).add(key);
    const ast = parse(file);
    const found = [];
    for (const statement of ast.statements) {
      if (
        ts.isFunctionDeclaration(statement) &&
        statement.name?.text === name &&
        statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) &&
        !statement.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
      ) {
        if (!statement.body) throw Error();
        found.push({
          path: file,
          startLine: ast.getLineAndCharacterOfPosition(statement.getStart(ast)).line + 1,
          endLine: ast.getLineAndCharacterOfPosition(statement.end - 1).line + 1,
        });
      }
      if (!ts.isExportDeclaration(statement) || statement.isTypeOnly) continue;
      if (!statement.exportClause) throw Error();
      if (!ts.isNamedExports(statement.exportClause)) continue;
      for (const item of statement.exportClause.elements) {
        if (item.isTypeOnly || item.name.text !== name) continue;
        if (!statement.moduleSpecifier || !ts.isStringLiteral(statement.moduleSpecifier))
          throw Error();
        const target = resolveImport(file, statement.moduleSpecifier.text, tracked);
        if (!target) throw Error();
        found.push(...exported(target, (item.propertyName ?? item.name).text, next));
      }
    }
    return found;
  }
  return (file, content, range) => {
    const names = ["getSubjectsForCell", "getPeriodSubject"];
    if (file.endsWith("/AdminLessonScheduleTables.tsx")) names.push("getCopySourceSubjectIds");
    const ast = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true);
    const imports = new Map();
    const bindings = new Set();
    const shadowedLocals = new Set();
    const calls = new Set();
    const declarations = ast.statements.filter(
      (node) => ts.isFunctionDeclaration(node) && node.name && node.body,
    );
    const owners = declarations.filter((node) => {
      const start = ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1;
      const end = ast.getLineAndCharacterOfPosition(node.end - 1).line + 1;
      return start <= range.startLine && end >= range.endLine;
    });
    function visit(node) {
      if (
        (ts.isParameter(node) ||
          ts.isVariableDeclaration(node) ||
          ts.isBindingElement(node) ||
          ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isClassDeclaration(node)) &&
        node.name &&
        ts.isIdentifier(node.name)
      )
        bindings.add(node.name.text);
      if (
        (ts.isParameter(node) || ts.isVariableDeclaration(node) || ts.isBindingElement(node)) &&
        ts.isIdentifier(node.name)
      )
        shadowedLocals.add(node.name.text);
      ts.forEachChild(node, visit);
    }
    visit(ast);
    const localFunctions = new Map();
    for (const declaration of declarations) {
      const name = declaration.name.text;
      localFunctions.set(name, [...(localFunctions.get(name) ?? []), declaration]);
    }
    const visited = new Set();
    function reachable(node) {
      if (visited.has(node)) return;
      visited.add(node);
      function scan(child) {
        const expression = ts.isCallExpression(child)
          ? child.expression
          : ts.isJsxOpeningElement(child) || ts.isJsxSelfClosingElement(child)
            ? child.tagName
            : null;
        if (expression && ts.isIdentifier(expression)) {
          const name = expression.text;
          calls.add(name);
          const local = localFunctions.get(name);
          if (local?.length === 1 && !shadowedLocals.has(name)) reachable(local[0]);
        }
        ts.forEachChild(child, scan);
      }
      scan(node.body);
    }
    if (owners.length === 1) reachable(owners[0]);
    for (const statement of ast.statements) {
      if (
        !ts.isImportDeclaration(statement) ||
        statement.importClause?.isTypeOnly ||
        !ts.isStringLiteral(statement.moduleSpecifier)
      )
        continue;
      const named = statement.importClause?.namedBindings;
      if (!named || !ts.isNamedImports(named)) continue;
      const target = resolveImport(file, statement.moduleSpecifier.text, tracked);
      if (!target) continue;
      for (const item of named.elements) {
        if (item.isTypeOnly) continue;
        const name = (item.propertyName ?? item.name).text;
        if (!names.includes(name)) continue;
        const local = item.name.text;
        imports.set(name, [...(imports.get(name) ?? []), { local, target }]);
      }
    }
    return names.map((name) => {
      let declaration = null;
      try {
        const candidates = imports.get(name) ?? [];
        if (!ast.parseDiagnostics.length && candidates.length === 1) {
          const { local, target } = candidates[0];
          if (calls.has(local) && !bindings.has(local)) {
            const matches = exported(target, name);
            if (matches.length === 1) declaration = matches[0];
          }
        }
      } catch {
        /* Unverified call or declaration. */
      }
      return { name, declaration };
    });
  };
}

function inIntegrationHistory(root, revision, buildRevision) {
  const firstParentIncludes = (tip) =>
    git(root, ["rev-list", "--first-parent", tip]).split(/\r?\n/).includes(revision);
  const integration = "refs/remotes/origin/migration/fsd";
  const refs = git(root, ["for-each-ref", "--format=%(refname)", integration]).split(/\r?\n/);
  if (refs.includes(integration) && firstParentIncludes(integration)) return true;

  // After branch deletion, recover the integration tip from a verified dev merge.
  const merges = git(root, [
    "log",
    "--first-parent",
    "--merges",
    "--max-parents=2",
    "--format=%H %P %s",
    "refs/remotes/origin/dev",
  ]);
  for (const line of merges.split(/\r?\n/)) {
    const [merge, , tip, ...subject] = line.split(" ");
    if (
      !/^Merge pull request #[1-9]\d* from Geumjeongyahak\/migration\/fsd$/.test(subject.join(" "))
    )
      continue;
    try {
      git(root, ["merge-base", "--is-ancestor", merge, buildRevision]);
    } catch {
      continue;
    }
    if (firstParentIncludes(tip)) return true;
  }
  return false;
}

export function readInspector(root, buildRevision, supplied) {
  try {
    const dir = resolve(root, ".quality-results/inspector");
    if (!sha(buildRevision)) return unavailable();
    const preferred = resolve(dir, "architecture-manifest.json");
    const legacy = resolve(dir, "manifest.json");
    const storedPath = "docs/quality/inspector/";
    const historical = supplied === undefined && !existsSync(preferred) && !existsSync(legacy);
    const manifest =
      supplied ??
      JSON.parse(
        historical
          ? git(root, ["show", buildRevision + ":" + storedPath + "architecture-manifest.json"])
          : readFileSync(existsSync(preferred) ? preferred : legacy, "utf8"),
      );
    const revision = manifest.revision;
    if (
      !sha(revision) ||
      manifest.schemaVersion !== 1 ||
      manifest.publication?.status !== "approved" ||
      !Array.isArray(manifest.screens) ||
      !manifest.screens.length
    )
      return unavailable();
    if (historical) {
      if (revision === buildRevision) return unavailable();
      // Integration history can be the second parent of a dev merge.
      // A failed ancestry check is caught below and leaves the capture unavailable.
      execFileSync("git", ["merge-base", "--is-ancestor", revision, buildRevision], {
        cwd: root,
        stdio: "ignore",
      });
      // PR checkouts can contain their own merge commits. Require the measured
      // merge on the integration branch's first-parent history as well.
      if (!inIntegrationHistory(root, revision, buildRevision)) return unavailable();
      const [parents, subject] = git(root, ["show", "-s", "--format=%P%n%s", revision])
        .trim()
        .split(/\r?\n/);
      if (
        !parents ||
        parents.split(" ").length < 2 ||
        !/^Merge pull request #\d+ from \S+/.test(subject ?? "")
      )
        return unavailable();
    } else if (revision !== buildRevision) return unavailable();
    const readMap = (name) => {
      try {
        return JSON.parse(git(root, ["show", revision + ":docs/migration/" + name + ".json"]));
      } catch {
        return null;
      }
    };
    const matrix = readMap("verification-matrix");
    const api = readMap("api-map");
    const state = readMap("state-map");
    const tracked = new Set(git(root, ["ls-tree", "-r", "--name-only", revision]).split(/\r?\n/));
    const traceFunctions = functionEvidence(root, revision, tracked);
    function dependencies(path, content) {
      const ast = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true);
      return ast.statements.filter(ts.isImportDeclaration).flatMap((node) => {
        if (!ts.isStringLiteral(node.moduleSpecifier)) return [];
        const spec = node.moduleSpecifier.text;
        const target = resolveImport(path, spec, tracked);
        return target ? [{ path: target, typeOnly: Boolean(node.importClause?.isTypeOnly) }] : [];
      });
    }
    const businesses = new Set((matrix?.businesses ?? []).map((b) => b.id));
    const scenarios = new Set((matrix?.scenarios ?? []).map((s) => s.id));
    const seen = new Set();
    const screens = manifest.screens.map((screen) => {
      const { viewport, scroll, image, regions } = screen;
      if (
        !id(screen.id) ||
        seen.has(screen.id) ||
        !label(screen.title) ||
        !label(screen.role) ||
        !label(screen.state) ||
        typeof screen.route !== "string" ||
        !/^\/[\w/()-]*$/.test(screen.route) ||
        !integer(viewport?.width) ||
        !viewport.width ||
        !integer(viewport.height) ||
        !viewport.height ||
        !integer(scroll?.x) ||
        !integer(scroll.y) ||
        !imagePath(image?.path) ||
        !/^[a-f0-9]{64}$/.test(image.sha256) ||
        !Array.isArray(regions)
      )
        throw Error();
      seen.add(screen.id);
      let png;
      if (historical) {
        png = execFileSync("git", ["show", buildRevision + ":" + storedPath + image.path], {
          cwd: root,
          stdio: ["ignore", "pipe", "ignore"],
          maxBuffer: 32 * 1024 * 1024,
        });
      } else {
        const file = realpathSync(resolve(dir, image.path));
        const rel = relative(realpathSync(dir), file);
        if (rel.startsWith("..") || isAbsolute(rel)) throw Error();
        png = readFileSync(file);
      }
      if (
        png.length < 24 ||
        png.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" ||
        png.readUInt32BE(16) !== viewport.width ||
        png.readUInt32BE(20) !== viewport.height ||
        createHash("sha256").update(png).digest("hex") !== image.sha256
      )
        throw Error();
      const ids = new Set();
      const mapped = regions.map((region) => {
        const b = region.box;
        if (
          !id(region.id) ||
          ids.has(region.id) ||
          !label(region.label) ||
          !b ||
          ![b.x, b.y, b.width, b.height].every((n) => Number.isFinite(n) && n >= 0) ||
          !b.width ||
          !b.height ||
          b.x + b.width > viewport.width ||
          b.y + b.height > viewport.height
        )
          throw Error();
        ids.add(region.id);
        let source = null;
        const s = region.source;
        if (
          s &&
          sourcePath(s.path) &&
          integer(s.startLine) &&
          s.startLine > 0 &&
          integer(s.endLine) &&
          s.endLine >= s.startLine &&
          label(s.layer) &&
          label(s.slice) &&
          label(s.segment)
        ) {
          try {
            const content = git(root, ["show", revision + ":" + s.path]);
            const lines = content.split(/\r?\n/);
            if (lines.at(-1) === "") lines.pop();
            if (s.endLine <= lines.length)
              source = {
                path: s.path,
                startLine: s.startLine,
                endLine: s.endLine,
                layer: s.layer,
                slice: s.slice,
                segment: s.segment,
                dependencies: dependencies(s.path, content),
                functions: traceFunctions(s.path, content, s),
              };
          } catch {
            /* Unverified source remains unmapped. */
          }
        }
        const l = region.links;
        const idsOnly = (values, known) =>
          Array.isArray(values) ? values.filter((v) => typeof v === "string" && known.has(v)) : [];
        const workId = id(l?.workId) && businesses.has(l.workId) ? l.workId : null;
        const functions = new Set(
          (api?.businesses?.[workId] ?? []).flatMap((m) =>
            (m.functions ?? []).map((f) => m.module + "." + f),
          ),
        );
        const states = new Set(state?.businesses?.[workId] ? [workId] : []);
        let flowPath = null;
        if (
          typeof l?.flowPath === "string" &&
          /^docs\/architecture\/flows\/[A-Za-z0-9_-]+\.md$/.test(l.flowPath)
        ) {
          try {
            git(root, ["show", revision + ":" + l.flowPath]);
            flowPath = l.flowPath;
          } catch {
            /* Missing flow. */
          }
        }
        return {
          id: region.id,
          label: region.label,
          box: { x: b.x, y: b.y, width: b.width, height: b.height },
          source,
          links: workId
            ? {
                workId,
                scenarioIds: idsOnly(l.scenarioIds, scenarios),
                apiIds: idsOnly(l.apiIds, functions),
                stateIds: idsOnly(l.stateIds, states),
                flowPath,
              }
            : null,
        };
      });
      return {
        id: screen.id,
        title: screen.title,
        route: screen.route,
        role: screen.role,
        state: screen.state,
        imageSha256: image.sha256,
        viewport: { width: viewport.width, height: viewport.height },
        scroll: { x: scroll.x, y: scroll.y },
        image: "data:image/png;base64," + png.toString("base64"),
        regions: mapped,
      };
    });
    return {
      status: "available",
      kind: historical ? "historical" : "current",
      revision,
      buildRevision,
      screens,
    };
  } catch {
    return unavailable();
  }
}
