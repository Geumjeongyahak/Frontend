import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Browser, type Page } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";
import { sha } from "./image-checks";
import {
  assertManifestAvailable,
  manifestNames,
  screens,
  validateBox,
  validateSources,
  makeManifest,
} from "./inspector-metadata.cjs";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const runId = process.env.INSPECTOR_RUN_ID;
if (!runId || !/^[a-f0-9-]{36}$/.test(runId)) throw new Error("Invalid inspector run ID");
const output = path.resolve(".quality-results/inspector");

function revision() {
  const git = (args: string[]) =>
    execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const sha = git(["rev-parse", "HEAD"]);
  const sources = screens.flatMap((screen) =>
    screen.regions.flatMap(
      (region: { source: { path: string }; links: { flowPath: string | null } }) =>
        region.links.flowPath ? [region.source.path, region.links.flowPath] : [region.source.path],
    ),
  );
  git(["diff", "--quiet", "HEAD", "--", ...sources]);
  for (const file of sources) git(["ls-files", "--error-unmatch", "--", file]);
  return sha;
}

async function prepareAdmin(admin: string) {
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(students.status === 200 && Array.isArray(students.data));
  const classroomId = students.data
    .find((student) => student.name === "테스트학생")
    ?.classrooms?.find((room: { name: string }) => room.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const subjects = await apiRequest("GET", "subjects?classroomId=" + classroomId, undefined, admin);
  requireIsolation(subjects.status === 200 && Array.isArray(subjects.data));
  const exists = subjects.data.some(
    (subject) => subject.startAt <= "2099-03-31" && subject.endAt >= "2099-03-01",
  );
  if (!exists) {
    const created = await apiRequest(
      "POST",
      "subjects",
      {
        classroomId,
        name: "검증과목",
        dayOfWeek: "MONDAY",
        period: 1,
        startAt: "2099-03-01",
        endAt: "2099-03-31",
        startTime: "19:20:00",
        endTime: "20:00:00",
      },
      admin,
    );
    requireIsolation(created.status === 201);
  }
}

async function capture(browser: Browser, index: number, token: string) {
  const screen = screens[index];
  const context = await browser.newContext({
    viewport: screen.viewport,
    deviceScaleFactor: 1,
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    proxy: { server: "http://127.0.0.1:9", bypass: "<-loopback>,127.0.0.1:3000,127.0.0.1:18080" },
  });
  const errors: string[] = [];
  try {
    await context.addInitScript(
      ({ token, site }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { token, site },
    );
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && ![site, api].includes(url.origin))
        errors.push("External request");
      if (url.origin === api && !["GET", "HEAD", "OPTIONS"].includes(request.method()))
        errors.push("Unexpected API write");
    });
    page.on("pageerror", () => errors.push("Page error"));
    page.on("response", (response) => {
      if (response.status() >= 400) errors.push("HTTP error");
    });
    // The teacher page uses server date for hydration, as in schedule-perf.
    if (screen.id !== "teacher-weekly")
      await page.clock.setFixedTime(new Date("2099-03-15T12:00:00+09:00"));
    await page.goto(site + screen.route, { waitUntil: "load" });
    await expect(page).toHaveURL(site + screen.route);
    if (screen.id === "admin-copy") {
      await page
        .getByRole("navigation", { name: "관리자 메뉴" })
        .getByRole("button", { name: "수업 관리", exact: true })
        .click();
      await expect(page.getByText("주중 시간표", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "시간표 설정", exact: true }).click();
      await page.getByRole("button", { name: "시간표 복사", exact: true }).click();
    } else {
      await expect(page.getByText("주중 시간표", { exact: true })).toBeVisible();
    }
    if (screen.id === "teacher-weekly") {
      await page
        .getByLabel("주간 시간표 이동", { exact: true })
        .locator('input[type="date"]')
        .fill("2099-03-15", { force: true });
      await expect(page.getByText("검증과목", { exact: true }).first()).toBeVisible();
    }
    const locator =
      screen.id === "admin-copy"
        ? page.getByRole("dialog", { name: "시간표 복사", exact: true })
        : screen.id === "teacher-weekly"
          ? page.getByLabel("주간 시간표 이동", { exact: true })
          : page.getByRole("button", { name: "다음 주", exact: true });
    return await measure(page, locator, screen, errors);
  } finally {
    await context.close();
  }
}

async function measure(
  page: Page,
  locator: ReturnType<Page["locator"]>,
  screen: (typeof screens)[number],
  errors: string[],
) {
  await expect(locator).toHaveCount(1);
  await expect(locator).toBeVisible();
  await locator.scrollIntoViewIfNeeded();
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle");
  const box = await locator.boundingBox();
  validateBox(box, screen.viewport);
  const scroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  const png = await page.screenshot({
    animations: "disabled",
    caret: "hide",
    fullPage: false,
    scale: "css",
  });
  const after = await locator.boundingBox();
  const afterScroll = await page.evaluate(() => ({ x: window.scrollX, y: window.scrollY }));
  if (
    JSON.stringify(box) !== JSON.stringify(after) ||
    JSON.stringify(scroll) !== JSON.stringify(afterScroll)
  )
    throw new Error("Layout changed during capture");
  if (errors.length) throw new Error("Unexpected browser activity");
  return { screen, box, scroll, png };
}

test("P3-03 isolated inspector capture", async ({ browser }) => {
  verifyStack();
  const resolved = validateSources(process.cwd(), screens);
  const sha256Revision = revision();
  assertManifestAvailable(output);
  const admin = await login("admin@example.test");
  await prepareAdmin(admin);
  const email = "inspector-" + randomUUID() + "@example.test";
  const created = await apiRequest(
    "POST",
    "users",
    {
      email,
      password: "BrowserOnly1!",
      name: "검증교원",
      birthDate: "1990-01-01",
      role: "VOLUNTEER",
    },
    admin,
  );
  requireIsolation(created.status === 201);
  const teacher = await login(email);
  const images = path.join(output, "images");
  fs.mkdirSync(images, { recursive: true });
  const samples = [];
  for (const [index, screen] of screens.entries()) {
    const result = await capture(browser, index, screen.role === "ADMIN" ? admin : teacher);
    const imagePath = "images/" + runId + "-" + screen.id + ".png";
    fs.writeFileSync(path.join(output, imagePath), result.png, { flag: "wx" });
    samples.push({
      ...screen,
      scroll: result.scroll,
      image: { path: imagePath, sha256: sha(result.png) },
      regions: screen.regions.map((region: { id: string }) => ({ ...region, box: result.box })),
    });
  }
  if (revision() !== sha256Revision) throw new Error("Revision changed during capture");
  const manifest = makeManifest(sha256Revision, runId, samples, resolved);
  fs.writeFileSync(
    path.join(output, manifestNames.current),
    JSON.stringify(
      {
        ...manifest,
        environment: {
          browser: browser.version(),
          locale: "ko-KR",
          timezone: "Asia/Seoul",
          deviceScaleFactor: 1,
        },
      },
      null,
      2,
    ) + "\n",
    { flag: "wx" },
  );
});
