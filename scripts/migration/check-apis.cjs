/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS entry point. */
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
/* eslint-enable @typescript-eslint/no-require-imports */

// 업무별로 확인할 API 범위다. 공유 모듈은 함수 이름으로 범위를 좁힌다.
const scopes = {
  A01: [
    "post:getPublic|getPosts",
    "meetingRecord:getMeetingRecords",
    "dailySchedule:getDaily",
    "event:getEvents",
  ],
  A02: ["auth:."],
  A03: ["user:getCurrentUser|updateCurrentUser", "auth:connect|logout", "file:uploadProfileImage"],
  A04: ["siteContent:^(?!uploadSiteContentImage$).", "siteContent:^uploadSiteContentImage$"],
  A05: ["post:.", "channel:get", "file:uploadPost|uploadAttachment"],
  A06: ["teacherApplication:."],
  A07: ["user:.", "department:get", "classroom:get"],
  A08: ["student:.", "classroom:get"],
  A09: ["department:.", "classroom:.", "user:getUsers"],
  B01: ["subject:.", "lesson:get", "user:getTeacher"],
  B02: [
    "subject:.",
    "lesson:.",
    "dailySchedule:get|updateStatus",
    "classroom:get",
    "request:LessonExchange|Absence",
  ],
  B03: ["event:."],
  B04: ["dailySchedule:getDaily|updateTeacher|checkOut|correctTeacher", "lesson:get"],
  B05: ["dailySchedule:getDaily|updateStudent|AttendanceSheet", "student:get"],
  B06: ["dailySchedule:getDaily|Journal|updateStatus", "lesson:get", "subject:get"],
  B07: ["lessonExchange:.", "user:get"],
  B08: ["request:Absence", "user:get"],
  C01: ["request:PurchaseRequest|PurchaseItem", "vendor:get", "classroom:get", "department:get"],
  C02: ["request:PurchaseRequest|confirmPurchase|reportAdminPurchase", "vendor:get|charge"],
  C03: ["request:report|Receipt|Reconfirmation", "file:uploadPurchase|uploadAdminPurchase"],
  C04: ["request:Proposal|Resolution|ExpenseDocument", "file:uploadAdminPurchase"],
  C05: ["vendor:."],
  D01: [
    "meetingRecord:getMeeting|createMeeting|updateMeeting|deleteMeeting|linkMeeting|attachMeeting",
    "file:upload",
  ],
  D02: ["meetingRecord:AbsenceReport"],
  D03: ["post:.", "comment:.", "channel:get", "file:upload"],
  D04: ["post:.", "comment:.", "channel:get", "file:upload"],
  D05: ["post:.", "comment:.", "channel:get", "file:upload"],
  D06: ["post:.", "channel:get"],
  D07: ["user:getTeacherContacts", "student:get", "classroom:get"],
  E01: ["post:.", "comment:.", "channel:get", "file:upload"],
  E02: ["channel:."],
  E03: ["push:."],
  E04: ["auth:adminLogin|logout", "user:getCurrentUser"],
  F01: [],
  F02: ["auth:logout", "user:getCurrentUser"],
};

const expectedIds = Object.entries({ A: 9, B: 8, C: 5, D: 7, E: 4, F: 2 }).flatMap(
  ([letter, count]) =>
    Array.from({ length: count }, (_, i) => letter + String(i + 1).padStart(2, "0")),
);

function walk(root, dir) {
  if (!fs.existsSync(path.join(root, dir))) return [];
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    if (["node_modules", ".next", "__tests__", "__mocks__", "test", "tests"].includes(entry.name))
      return [];
    const file = dir + "/" + entry.name;
    if (entry.isDirectory()) return walk(root, file);
    return /\.[tj]sx?$/.test(file) && !/\.(test|spec)\./.test(file) ? [file] : [];
  });
}

function source(root, file) {
  return ts.createSourceFile(
    file,
    fs.readFileSync(path.join(root, file), "utf8").replace(/\r\n/g, "\n"),
    ts.ScriptTarget.Latest,
    true,
  );
}

function visit(node, fn) {
  fn(node);
  ts.forEachChild(node, (child) => visit(child, fn));
}

function catalog(root) {
  const files = [
    ...walk(root, "api").filter((file) => file.endsWith(".api.ts")),
    ...walk(root, "src").filter(
      (file) => file.endsWith(".api.ts") || /\/api\/[^/]+\.tsx?$/.test(file),
    ),
  ];
  const modules = {};
  const sources = [];
  const transports = new Map();
  const directModules = {};
  for (const file of files.sort()) {
    const sf = source(root, file);
    // Keep legacy keys stable and identify new modules by their full path.
    const name = file.startsWith("src/") ? file : path.basename(file, ".api.ts");
    const functions = {};
    const declarations = sf.statements.filter(
      (node) => ts.isFunctionDeclaration(node) && node.name && node.body,
    );
    const direct = {};
    for (const fn of declarations) {
      const calls = [];
      visit(fn.body, (node) => {
        if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
        const method = node.expression.name.text;
        if (!["get", "post", "put", "patch", "delete"].includes(method)) return;
        if (!/Client$/.test(node.expression.expression.getText(sf))) return;
        calls.push({
          method: method.toUpperCase(),
          endpoint: node.arguments[0]?.getText(sf) ?? null,
        });
      });
      if (calls.length) direct[fn.name.text] = calls;
    }
    modules[name] = { file, functions };
    sources.push({ file, sf, declarations, direct, functions });
    directModules[name] = { file, functions: { ...direct } };
    for (const [fn, requests] of Object.entries(direct)) {
      if (requests.every((r) => r.endpoint === "endpoint"))
        transports.set(name + "." + fn, requests);
    }
  }
  // Resolve named imports only after all direct HTTP calls are known.
  const { exported } = sourceResolver(root, directModules);
  for (const { file, sf, declarations, direct, functions } of sources) {
    for (const statement of sf.statements) {
      if (
        !ts.isImportDeclaration(statement) ||
        statement.importClause?.isTypeOnly ||
        !ts.isStringLiteral(statement.moduleSpecifier)
      )
        continue;
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      const target = resolveSource(root, file, statement.moduleSpecifier.text);
      for (const element of bindings.elements) {
        if (element.isTypeOnly) continue;
        const requests = transports.get(
          exported(target, (element.propertyName ?? element.name).text),
        );
        if (requests) direct[element.name.text] = requests;
      }
    }
    for (const fn of declarations) {
      const calls = [...(direct[fn.name.text] ?? [])];
      visit(fn.body, (node) => {
        if (!ts.isCallExpression(node) || !ts.isIdentifier(node.expression)) return;
        const delegate = direct[node.expression.text];
        if (!delegate) return;
        for (const request of delegate) {
          const argument = node.arguments[0]?.getText(sf);
          calls.push({
            method: request.method,
            endpoint: request.endpoint === "endpoint" && argument ? argument : request.endpoint,
            via: node.expression.text,
          });
        }
      });
      if (!calls.length) continue;
      functions[fn.name.text] = {
        line: sf.getLineAndCharacterOfPosition(fn.getStart(sf)).line + 1,
        requests: calls,
      };
    }
  }
  return modules;
}

function select(modules) {
  const businesses = {};
  for (const [id, rules] of Object.entries(scopes)) {
    businesses[id] = [];
    for (const rule of rules) {
      const [module, pattern] = rule.split(":");
      const regex = new RegExp(pattern, "i");
      const candidates = Object.keys(modules).filter(
        (key) =>
          key === module ||
          (module === "auth" && key === "src/entities/organization/user/api/session.api.ts") ||
          (key.startsWith("src/") &&
            path.basename(key).replace(/(?:\.api)?\.tsx?$/, "") === module),
      );
      if (!candidates.length) throw new Error("Unknown API module: " + module);
      const selected = candidates.flatMap((key) => {
        const names = Object.keys(modules[key].functions).filter((name) => regex.test(name));
        return names.length ? [{ module: key, functions: names }] : [];
      });
      if (!selected.length) throw new Error("Empty API selection: " + id + " " + rule);
      businesses[id].push(...selected);
    }
  }
  return businesses;
}

function resolveSource(root, from, specifier) {
  const base = specifier.startsWith("@fsd/")
    ? "src/" + specifier.slice(5)
    : specifier.startsWith("@/")
      ? specifier.slice(2)
      : specifier.startsWith(".")
        ? path.posix.normalize(path.posix.join(path.posix.dirname(from), specifier))
        : null;
  if (!base || base.startsWith("../") || path.posix.isAbsolute(base)) return null;
  const candidates = [
    base,
    ...[".ts", ".tsx", ".js", ".jsx", "/index.ts", "/index.tsx"].map((s) => base + s),
  ];
  if (/\.js$/.test(base)) candidates.push(base.slice(0, -3) + ".ts", base.slice(0, -3) + ".tsx");
  return (
    candidates.find((file) => {
      try {
        return fs.statSync(path.join(root, file)).isFile();
      } catch {
        return false;
      }
    }) ?? null
  );
}

function sourceResolver(root, modules) {
  const moduleFiles = new Map(Object.entries(modules).map(([key, module]) => [module.file, key]));
  const parsed = new Map();
  function parsedSource(file) {
    if (!parsed.has(file)) parsed.set(file, source(root, file));
    return parsed.get(file);
  }
  function exported(file, name, seen = new Set()) {
    if (!file) return null;
    const identity = file + ":" + name;
    if (seen.has(identity)) return null;
    seen.add(identity);
    const moduleKey = moduleFiles.get(file);
    if (moduleKey && modules[moduleKey].functions[name]) return moduleKey + "." + name;
    const sf = parsedSource(file);
    for (const statement of sf.statements) {
      if (
        !ts.isExportDeclaration(statement) ||
        statement.isTypeOnly ||
        !statement.exportClause ||
        !ts.isNamedExports(statement.exportClause)
      )
        continue;
      for (const element of statement.exportClause.elements) {
        if (element.isTypeOnly || element.name.text !== name) continue;
        const original = (element.propertyName ?? element.name).text;
        if (statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier))
          return exported(
            resolveSource(root, file, statement.moduleSpecifier.text),
            original,
            seen,
          );
        // An explicitly exported local import can also forward an API value.
        for (const imp of sf.statements) {
          if (
            !ts.isImportDeclaration(imp) ||
            imp.importClause?.isTypeOnly ||
            !ts.isStringLiteral(imp.moduleSpecifier)
          )
            continue;
          const bindings = imp.importClause?.namedBindings;
          if (!bindings || !ts.isNamedImports(bindings)) continue;
          const binding = bindings.elements.find(
            (item) => !item.isTypeOnly && item.name.text === original,
          );
          if (binding)
            return exported(
              resolveSource(root, file, imp.moduleSpecifier.text),
              (binding.propertyName ?? binding.name).text,
              seen,
            );
        }
      }
    }
    return null;
  }
  return { exported, parsedSource };
}
function callsites(root, modules) {
  const result = {};
  const { exported, parsedSource } = sourceResolver(root, modules);
  for (const file of ["app", "components", "hooks", "lib", "pwa", "src", "api"].flatMap((dir) =>
    walk(root, dir).sort(),
  )) {
    const sf = parsedSource(file);
    const imports = new Map();
    const queryHooks = new Map();
    for (const statement of sf.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
        continue;
      if (statement.importClause?.isTypeOnly) continue;
      const specifier = statement.moduleSpecifier.text;
      const bindings = statement.importClause?.namedBindings;
      if (!bindings || !ts.isNamedImports(bindings)) continue;
      if (specifier === "@tanstack/react-query") {
        for (const element of bindings.elements) {
          const name = (element.propertyName ?? element.name).text;
          if (!element.isTypeOnly && ["useQuery", "useMutation"].includes(name))
            queryHooks.set(element.name.text, name);
        }
        continue;
      }
      const target = resolveSource(root, file, specifier);
      if (!target) continue;
      for (const element of bindings.elements) {
        if (element.isTypeOnly) continue;
        const name = (element.propertyName ?? element.name).text;
        const key = exported(target, name);
        if (key) imports.set(element.name.text, key);
      }
    }
    if (!imports.size) continue;
    visit(sf, (node) => {
      let key;
      let callback;
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        key = imports.get(node.expression.text);
      } else if (
        ts.isPropertyAssignment(node) &&
        ts.isIdentifier(node.initializer) &&
        ts.isObjectLiteralExpression(node.parent) &&
        ts.isCallExpression(node.parent.parent) &&
        node.parent.parent.arguments[0] === node.parent &&
        ts.isIdentifier(node.parent.parent.expression)
      ) {
        const hook = queryHooks.get(node.parent.parent.expression.text);
        const property = node.name.getText(sf);
        if (
          (hook === "useQuery" && property === "queryFn") ||
          (hook === "useMutation" && property === "mutationFn")
        ) {
          key = imports.get(node.initializer.text);
          callback = property;
        }
      }
      if (!key) return;
      let owner = node.parent;
      const conditions = [];
      while (owner && !ts.isSourceFile(owner) && !ts.isFunctionLike(owner)) {
        if (ts.isIfStatement(owner)) conditions.push(owner.expression.getText(sf).slice(0, 160));
        owner = owner.parent;
      }
      const entry = {
        file,
        line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
        context:
          owner && !ts.isSourceFile(owner) ? (owner.name?.getText(sf) ?? "callback") : "module",
        conditions,
        ...(callback ? { kind: "reference", callback } : {}),
      };
      if (owner && !ts.isSourceFile(owner)) {
        const effects = [];
        visit(callback ? node.parent : owner, (child) => {
          if (ts.isCallExpression(child)) {
            const expression = child.expression.getText(sf);
            if (
              /^(?:set[A-Z]\w*|.*\.(?:invalidateQueries|setQueryData|resetQueries|removeQueries|reset|replace|push))$/.test(
                expression,
              )
            ) {
              effects.push({
                line: sf.getLineAndCharacterOfPosition(child.getStart(sf)).line + 1,
                action: expression,
                ...(expression.endsWith(".invalidateQueries")
                  ? { query: child.arguments[0]?.getText(sf).slice(0, 200) ?? null }
                  : {}),
              });
            }
          } else if (ts.isCatchClause(child)) {
            effects.push({
              line: sf.getLineAndCharacterOfPosition(child.getStart(sf)).line + 1,
              action: "catch",
            });
          }
        });
        entry.effects = effects.slice(0, 30);
      }
      (result[key] ??= []).push(entry);
    });
  }
  return result;
}

function generate(root) {
  const modules = catalog(root);
  const businesses = select(modules);
  const used = new Set(
    Object.values(businesses).flatMap((items) => items.map((item) => item.module)),
  );
  const selected = Object.fromEntries(Object.entries(modules).filter(([name]) => used.has(name)));
  const calls = callsites(root, selected);
  return {
    schemaVersion: 1,
    baseline: "f91ea9b9aba255fe2451c38a3dacd2e613d5daca",
    businesses,
    modules: selected,
    callsites: calls,
  };
}

function validate(root) {
  const actual = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/api-map.json"), "utf8"),
  );
  const states = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/state-map.json"), "utf8"),
  );
  const expected = generate(root);
  return validateMaps(root, actual, states, expected);
}

function validateMaps(root, actual, states, expected) {
  const errors = [];
  if (JSON.stringify(actual) !== JSON.stringify(expected))
    errors.push("API map differs from source");
  for (const id of expectedIds) {
    const state = states.businesses?.[id];
    if (
      !state ||
      !state.trigger ||
      !state.success ||
      !state.failure ||
      !state.reset ||
      !state.refs?.length
    ) {
      errors.push("Missing state evidence: " + id);
      continue;
    }
    for (const ref of state.refs) {
      if (!fs.existsSync(path.join(root, ref))) errors.push("Missing reference: " + ref);
    }
  }
  for (const id of Object.keys(states.businesses ?? {}))
    if (!expectedIds.includes(id)) errors.push("Unknown state: " + id);
  return errors;
}

if (require.main === module) {
  const root = process.cwd();
  if (process.argv.includes("--generate")) {
    fs.writeFileSync(
      path.join(root, "docs/migration/api-map.json"),
      JSON.stringify(generate(root), null, 2) + "\n",
    );
  } else {
    const errors = validate(root);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exitCode = 1;
    } else console.log("API/state maps validated for " + expectedIds.length + " businesses");
  }
}

module.exports = { generate, validate, validateMaps, expectedIds, catalog, callsites, select };
