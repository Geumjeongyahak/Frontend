import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test, expect, type Browser, type Page } from "@playwright/test";
import { verifyStack, login, apiRequest, requireIsolation } from "../browser/isolated-api";
import { sha, overflowPx } from "./image-checks";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const runId = process.env.SCHEDULE_PERF_RUN_ID;
if (!runId || !/^[a-f0-9-]{36}$/.test(runId))
  throw new Error("Invalid schedule performance run ID");
const output = path.resolve(".quality-results/schedule-perf", runId);
const clock = "2025-01-15T03:00:00Z";
type Case = {
  id: string;
  url: string;
  width: number;
  height: number;
  account?: "admin" | "teacher";
  ready: string;
  menu?: string;
};
const cases: Case[] = [
  { id: "home", url: "/", width: 1440, height: 960, ready: "공지사항" },
  {
    id: "admin-schedule",
    url: "/admin",
    width: 1440,
    height: 960,
    account: "admin",
    menu: "수업 관리",
    ready: "주중 시간표",
  },
  {
    id: "teacher-schedule",
    url: "/staff/class-management/weekly-schedule",
    width: 1440,
    height: 960,
    account: "teacher",
    ready: "주중 시간표",
  },
  {
    id: "mobile-schedule",
    url: "/schedule",
    width: 390,
    height: 844,
    account: "teacher",
    ready: "주중 시간표",
  },
];

let tokens: { admin: string; teacher: string };
test.beforeAll(async () => {
  // Checks the disposable stack and its loopback bindings before any API call.
  verifyStack();
  const admin = await login("admin@example.test");
  // The existing browser suite provisions a synthetic VOLUNTEER in the disposable DB.
  const email = "perf-teacher-" + randomUUID() + "@example.test";
  const created = await apiRequest(
    "POST",
    "users",
    {
      email,
      password: "BrowserOnly1!",
      name: "성능검증교원",
      birthDate: "1990-01-01",
      role: "VOLUNTEER",
    },
    admin,
  );
  requireIsolation(created.status === 201);
  tokens = { admin, teacher: await login(email) };
});

async function visit(page: Page, item: Case, sampleId: string) {
  await page.goto(site + item.url, { waitUntil: "load" });
  await expect(page).toHaveURL(site + item.url);
  if (item.menu)
    await page
      .getByRole("navigation", { name: "관리자 메뉴" })
      .getByRole("button", { name: item.menu, exact: true })
      .click();
  await expect(page.getByText(item.ready, { exact: true }).first()).toBeVisible({ timeout: 20000 });
  if (item.id === "home") {
    await expect(page.getByRole("form", { name: "로그인 폼" })).toBeVisible();
    await expect(page.getByText("공지사항 불러오는 중...", { exact: true })).toBeHidden();
  }
  const readyMs = await page.evaluate(() => Math.round(performance.now()));
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle");
  const overflow = await overflowPx(page);
  const sample = await page.evaluate(
    ({ overflowPx, readyMs }) => {
      const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
      const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const scripts = resources.filter(
        (e) => e.initiatorType === "script" || /\.js(?:\?|$)/.test(e.name),
      );
      return {
        loadMs: nav.loadEventEnd || null,
        readyMs,
        requests: resources.length + 1,
        transferBytes: [nav, ...resources].reduce((sum, e) => sum + e.transferSize, 0),
        jsEncodedBytes: scripts.reduce((sum, e) => sum + e.encodedBodySize, 0),
        overflowPx,
      };
    },
    { overflowPx: overflow, readyMs },
  );
  if (sample.loadMs === null || sample.jsEncodedBytes <= 0)
    throw new Error("Incomplete navigation timing");
  const png = await page.screenshot({ animations: "disabled", caret: "hide" });
  const pngSha256 = sha(png);
  const dir = path.join(output, item.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, sampleId + ".png"), png, { flag: "wx" });
  fs.writeFileSync(
    path.join(dir, sampleId + ".json"),
    JSON.stringify({ ...sample, pngSha256 }, null, 2),
    { flag: "wx" },
  );
  return { ...sample, pngSha256 };
}
type Sample = Awaited<ReturnType<typeof visit>>;
function summarize(samples: Sample[]) {
  const median = (values: number[]) =>
    [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const keys = [
    "loadMs",
    "readyMs",
    "requests",
    "transferBytes",
    "jsEncodedBytes",
    "overflowPx",
  ] as const;
  return {
    samples,
    median: Object.fromEntries(keys.map((key) => [key, median(samples.map((s) => s[key]!))])),
  };
}

async function collect(browser: Browser, item: Case) {
  const cold: Sample[] = [],
    warm: Sample[] = [];
  const errors: string[] = [];
  for (let i = 0; i < 3; i++) {
    // A fresh context is cold; same context after about:blank retains HTTP cache.
    // Playwright request routing is deliberately not enabled because it disables HTTP cache.
    const context = await browser.newContext({
      viewport: { width: item.width, height: item.height },
      deviceScaleFactor: 1,
      locale: "ko-KR",
      timezoneId: "Asia/Seoul",
      reducedMotion: "reduce",
      serviceWorkers: "block",
      proxy: { server: "http://127.0.0.1:9", bypass: "<-loopback>,127.0.0.1:3000,127.0.0.1:18080" },
    });
    if (item.account) {
      await context.addInitScript(
        ({ token, origin }) => {
          if (location.origin === origin) localStorage.setItem("geumjeongyahak.accessToken", token);
        },
        { token: tokens[item.account], origin: site },
      );
    }
    await context.addInitScript(
      (fixed) => {
        performance.setResourceTimingBufferSize(5000);
        if (fixed === null) return;
        const NativeDate = Date;
        const timestamp = NativeDate.parse(fixed);
        Date = new Proxy(NativeDate, {
          construct(target, args) {
            return Reflect.construct(target, args.length ? args : [timestamp]);
          },
          apply() {
            return new NativeDate(timestamp).toString();
          },
          get(target, prop, receiver) {
            return prop === "now" ? () => timestamp : Reflect.get(target, prop, receiver);
          },
        });
      },
      item.id === "teacher-schedule" ? null : clock,
    );
    await context.routeWebSocket("**/*", (socket) => socket.close());
    const page = await context.newPage();
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (["http:", "https:"].includes(url.protocol) && ![site, api].includes(url.origin))
        errors.push("external origin");
      if (url.origin === api && !["GET", "HEAD", "OPTIONS"].includes(request.method()))
        errors.push("unexpected API write");
    });
    page.on("response", (response) => {
      if (response.status() >= 400)
        errors.push("HTTP " + response.status() + " " + new URL(response.url()).pathname);
    });
    page.on("pageerror", (error) => {
      const reactCode = /(?:Minified React error #|react\.dev\/errors\/)(\d+)/i.exec(
        error.message,
      )?.[1];
      errors.push(reactCode ? "page error React #" + reactCode : "page error");
    });
    page.on("requestfailed", (request) => {
      if (
        request.headers()["next-router-prefetch"] === "1" &&
        request.failure()?.errorText === "net::ERR_ABORTED"
      )
        return;
      errors.push("request failed " + new URL(request.url()).pathname);
    });
    try {
      cold.push(await visit(page, item, "cold-" + (i + 1)));
      await page.goto("about:blank");
      warm.push(await visit(page, item, "warm-" + (i + 1)));
    } finally {
      await context.close();
    }
  }
  expect(errors).toEqual([]);
  const result = {
    runId,
    revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    browser: browser.version(),
    route: item.url,
    viewport: { width: item.width, height: item.height },
    locale: "ko-KR",
    timezone: "Asia/Seoul",
    clock: item.id === "teacher-schedule" ? "browser current time" : clock,
    executionDateKst: new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
    repetitions: 3,
    termination: "load, visible readiness, fonts ready, network idle",
    cold: summarize(cold),
    warm: summarize(warm),
  };
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, item.id, "metrics.json"), JSON.stringify(result, null, 2), {
    flag: "wx",
  });
}

for (const item of cases) {
  test("P0-06 " + item.id + " initial and revisited loads", async ({ browser }) => {
    await collect(browser, item);
  });
}
