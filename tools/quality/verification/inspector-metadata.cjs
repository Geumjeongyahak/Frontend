/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS metadata. */
const fs = require("node:fs");
const path = require("node:path");

const links = {
  workId: "B02",
  scenarioIds: ["B02-normal"],
  apiIds: ["subject.getSubjects", "lesson.getLessons"],
  stateIds: ["B02"],
  flowPath: null,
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
          path: "components/admin/lesson-management/AdminLessonScheduleTables.tsx",
          startLine: 1004,
          endLine: 1078,
          layer: "legacy",
          slice: "lesson-management",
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
          path: "components/staff/class-management/weekly-schedule/WeeklySchedulePageClient.tsx",
          startLine: 368,
          endLine: 404,
          layer: "legacy",
          slice: "weekly-schedule",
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
          path: "pwa/components/MobileWeeklySchedulePage.tsx",
          startLine: 414,
          endLine: 436,
          layer: "legacy",
          slice: "mobile-weekly-schedule",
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

function validateSources(root, items) {
  const matrix = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/verification-matrix.json"), "utf8"),
  );
  const api = JSON.parse(fs.readFileSync(path.join(root, "docs/migration/api-map.json"), "utf8"));
  const state = JSON.parse(
    fs.readFileSync(path.join(root, "docs/migration/state-map.json"), "utf8"),
  );
  for (const screen of items)
    for (const region of screen.regions) {
      const source = region.source;
      const lines = fs.readFileSync(path.join(root, source.path), "utf8").split(/\r?\n/);
      if (
        source.startLine < 1 ||
        source.endLine > lines.length ||
        source.endLine < source.startLine ||
        !lines
          .slice(source.startLine - 1, source.endLine)
          .join("\n")
          .includes(region.anchor)
      )
        throw new Error("Source anchor missing: " + source.path);
      if (
        !matrix.businesses.some((b) => b.id === region.links.workId) ||
        !state.businesses[region.links.workId] ||
        !region.links.scenarioIds.every((id) =>
          matrix.scenarios.some((s) => s.id === id && s.businessId === region.links.workId),
        ) ||
        !region.links.apiIds.every((id) => {
          const [module, fn] = id.split(".");
          return Boolean(api.modules[module]?.functions[fn]);
        })
      )
        throw new Error("Business reference missing: " + region.id);
    }
}

function makeManifest(revision, runId, samples) {
  if (
    !/^[a-f0-9]{40}$/.test(revision) ||
    !/^[a-z0-9-]+$/.test(runId) ||
    samples.length !== screens.length ||
    screens.some((s) => !samples.some((v) => v.id === s.id))
  )
    throw new Error("Incomplete capture");
  const result = samples.map((sample) => {
    const definition = screens.find((s) => s.id === sample.id);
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

module.exports = { screens, validateBox, validateSources, makeManifest };
