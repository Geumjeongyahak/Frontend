/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS metadata. */
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const manifestNames = { current: "architecture-manifest.json", legacy: "manifest.json" };

function assertManifestAvailable(output) {
  if (Object.values(manifestNames).some((name) => fs.existsSync(path.join(output, name)))) {
    throw new Error("Archive the previous inspector capture first");
  }
}

function validateFlowPath(root, workId, flowPath) {
  if (flowPath === null) return;
  if (
    typeof flowPath !== "string" ||
    !/^docs\/architecture\/flows\/[A-Za-z0-9_-]+\.md$/.test(flowPath) ||
    !/^[A-Z]\d{2}$/.test(workId)
  ) {
    throw new Error("Invalid flow path or work ID");
  }
  const text = fs.readFileSync(path.join(root, flowPath), "utf8");
  if (!new RegExp("\\b" + workId + "\\b").test(text))
    throw new Error("Flow business reference missing: " + workId);
}

const links = {
  workId: "B02",
  scenarioIds: ["B02-normal"],
  apiIds: ["subject.getSubjects", "lesson.getLessons"],
  stateIds: ["B02"],
  flowPath: "docs/architecture/flows/timetable.md",
};
const screens = [
  {
    id: "admin-copy",
    title: "관리자 시간표 복사",
    route: "/admin",
    role: "ADMIN",
    state: "복사 모달 열림",
    viewport: { width: 1440, height: 960 },
    regions: [
      {
        id: "copy-dialog",
        label: "시간표 복사 모달",
        locator: 'role=dialog[name="시간표 복사"]',
        source: {
          path: "src/widgets/admin/timetable-management/ui/AdminLessonScheduleTables.tsx",
          layer: "widgets",
          slice: "admin/timetable-management",
          segment: "ui",
        },
        anchor: 'aria-labelledby="schedule-copy-modal-title"',
        links: {
          ...links,
          scenarioIds: ["SCHEDULE-COPY-003", "SCHEDULE-COPY-004"],
          apiIds: ["subject.getSubjects", "subject.copySubjects"],
        },
      },
    ],
  },
  {
    id: "teacher-weekly",
    title: "교원 주간 시간표",
    route: "/staff/class-management/weekly-schedule",
    role: "VOLUNTEER",
    state: "주간 이동 표시",
    viewport: { width: 1440, height: 960 },
    regions: [
      {
        id: "week-navigation",
        label: "주간 시간표 이동",
        locator: 'label="주간 시간표 이동"',
        source: {
          path: "src/_pages/staff/weekly-schedule/ui/WeeklySchedulePage.tsx",
          layer: "pages",
          slice: "staff/weekly-schedule",
          segment: "ui",
        },
        anchor: 'aria-label="주간 시간표 이동"',
        links,
      },
    ],
  },
  {
    id: "mobile-weekly",
    title: "모바일 주간 시간표",
    route: "/schedule",
    role: "VOLUNTEER",
    state: "다음 주 버튼 표시",
    viewport: { width: 390, height: 844 },
    regions: [
      {
        id: "next-week",
        label: "다음 주 버튼",
        locator: 'role=button[name="다음 주"]',
        source: {
          path: "src/_pages/mobile/weekly-schedule/ui/MobileWeeklySchedulePage.tsx",
          layer: "pages",
          slice: "mobile/weekly-schedule",
          segment: "ui",
        },
        anchor: 'aria-label="다음 주"',
        links,
      },
    ],
  },
];

function validateBox(box, viewport) {
  if (
    !box ||
    ![box.x, box.y, box.width, box.height, viewport.width, viewport.height].every(
      Number.isFinite,
    ) ||
    box.x < 0 ||
    box.y < 0 ||
    box.width <= 0 ||
    box.height <= 0 ||
    box.x + box.width > viewport.width ||
    box.y + box.height > viewport.height
  )
    throw new Error("Region must be inside the viewport");
}

function resolveSourceRange(text, anchor, file = "source.tsx") {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if (source.parseDiagnostics.length) throw new Error("Invalid JSX source: " + file);
  const matches = [];
  function visit(node) {
    const opening = ts.isJsxElement(node)
      ? node.openingElement
      : ts.isJsxSelfClosingElement(node)
        ? node
        : null;
    if (
      opening &&
      opening.attributes.properties.some(
        (attribute) =>
          ts.isJsxAttribute(attribute) &&
          attribute.getText(source).replace(/\s*=\s*/g, "=") === anchor,
      )
    ) {
      matches.push({
        startLine: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
        endLine: source.getLineAndCharacterOfPosition(node.end - 1).line + 1,
      });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (matches.length !== 1)
    throw new Error("Expected one JSX anchor: " + file + " (" + matches.length + ")");
  return matches[0];
}

function resolveApiId(logicalId, workId, api) {
  const match = /^([a-zA-Z0-9_-]+)\.([a-zA-Z0-9_]+)$/.exec(logicalId);
  if (!match) throw new Error("Invalid logical API ID: " + logicalId);
  const [, logicalModule, fn] = match;
  const matches = (api.businesses[workId] ?? []).filter(({ module, functions }) => {
    const name = module.startsWith("src/")
      ? path.posix.basename(module).replace(/(?:\.api)?\.tsx?$/, "")
      : module;
    return (
      name === logicalModule &&
      functions.includes(fn) &&
      Boolean(api.modules[module]?.functions[fn])
    );
  });
  if (matches.length !== 1)
    throw new Error(
      "Expected one business API: " + workId + " " + logicalId + " (" + matches.length + ")",
    );
  return matches[0].module + "." + fn;
}

function validateSources(root, items) {
  const matrix = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/verification-matrix.json"), "utf8"),
  );
  const api = JSON.parse(fs.readFileSync(path.join(root, "docs/migration/api-map.json"), "utf8"));
  const state = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/state-map.json"), "utf8"),
  );
  return items.map((screen) => ({
    ...screen,
    regions: screen.regions.map((region) => {
      const source = region.source;
      const text = fs.readFileSync(path.join(root, source.path), "utf8");
      const range = resolveSourceRange(text, region.anchor, source.path);
      if (
        !matrix.businesses.some((b) => b.id === region.links.workId) ||
        !state.businesses[region.links.workId] ||
        !region.links.scenarioIds.every((id) =>
          matrix.scenarios.some((s) => s.id === id && s.businessId === region.links.workId),
        )
      )
        throw new Error("Business reference missing: " + region.id);
      validateFlowPath(root, region.links.workId, region.links.flowPath);
      if (
        !region.links.stateIds.every(
          (id) => id === region.links.workId && Boolean(state.businesses[id]),
        )
      ) {
        throw new Error("State reference missing: " + region.id);
      }
      const apiIds = region.links.apiIds.map((id) => resolveApiId(id, region.links.workId, api));
      if (new Set(apiIds).size !== apiIds.length)
        throw new Error("Duplicate API reference: " + region.id);
      return { ...region, source: { ...source, ...range }, links: { ...region.links, apiIds } };
    }),
  }));
}

function makeManifest(revision, runId, samples, resolved) {
  if (
    !/^[a-f0-9]{40}$/.test(revision) ||
    !/^[a-z0-9-]+$/.test(runId) ||
    !Array.isArray(resolved) ||
    resolved.length !== screens.length ||
    samples.length !== screens.length ||
    screens.some((s) => !samples.some((v) => v.id === s.id))
  )
    throw new Error("Incomplete capture");
  const result = samples.map((sample) => {
    const definition = resolved.find((s) => s.id === sample.id);
    if (
      !definition ||
      !/^images\/[a-z0-9-]+\.png$/.test(sample.image?.path) ||
      !/^[a-f0-9]{64}$/.test(sample.image?.sha256) ||
      !Number.isFinite(sample.scroll?.x) ||
      !Number.isFinite(sample.scroll?.y) ||
      sample.regions.length !== definition.regions.length
    )
      throw new Error("Invalid capture");
    const regions = definition.regions.map((region) => {
      const measured = sample.regions.find((r) => r.id === region.id);
      validateBox(measured?.box, definition.viewport);
      if (
        !Number.isSafeInteger(region.source.startLine) ||
        !Number.isSafeInteger(region.source.endLine) ||
        region.source.startLine < 1 ||
        region.source.endLine < region.source.startLine
      )
        throw new Error("Unresolved source range");
      return {
        id: region.id,
        label: region.label,
        locator: region.locator,
        source: region.source,
        links: region.links,
        box: measured.box,
      };
    });
    return {
      id: definition.id,
      title: definition.title,
      route: definition.route,
      role: definition.role,
      state: definition.state,
      viewport: definition.viewport,
      scroll: sample.scroll,
      image: sample.image,
      regions,
    };
  });
  return { schemaVersion: 1, revision, runId, publication: { status: "pending" }, screens: result };
}

module.exports = {
  manifestNames,
  assertManifestAvailable,
  validateFlowPath,
  screens,
  validateBox,
  validateSources,
  makeManifest,
  resolveSourceRange,
  resolveApiId,
};
