import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const site = "http://127.0.0.1:3001";
const api = "http://127.0.0.1:18081";
const paths = ["/api/v1/classrooms", "/api/v1/subjects", "/api/v1/lessons"] as const;
const headers = {
  "access-control-allow-origin": site,
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, accept, authorization",
};
const user = { id: 1, name: "합성 교원", email: "member@example.test", role: "VOLUNTEER" };
const data: Record<(typeof paths)[number], unknown> = {
  "/api/v1/classrooms": { content: [{ id: 1, name: "합성 분반", type: "WEEKDAY" }] },
  "/api/v1/subjects": [],
  "/api/v1/lessons": [],
};

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

async function setup(context: BrowserContext, page: Page) {
  const unexpected: string[] = [];
  await page.addInitScript(() => {
    if (location.origin !== "http://127.0.0.1:3001" || sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "yes");
    localStorage.setItem("geumjeongyahak.accessToken", "synthetic-old-access");
    localStorage.setItem("geumjeongyahak.refreshToken", "synthetic-old-refresh");
  });
  await context.routeWebSocket("**/*", (socket) => socket.close());
  return unexpected;
}

test("SESSION-RETRY-001 concurrent unauthorized requests share a refresh and retry", async ({
  context,
  page,
}) => {
  const unexpected = await setup(context, page);
  const attempts = new Map<string, string[]>();
  const allStarted = gate();
  const allUnauthorized = gate();
  const unauthorized = new Set<string>();
  let refreshes = 0;
  let started = 0;

  page.on("response", (response) => {
    const path = new URL(response.url()).pathname;
    if (response.status() === 401 && paths.some((p) => p === path)) {
      unauthorized.add(path);
      if (unauthorized.size === paths.length) allUnauthorized.release();
    }
  });
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === site && ["GET", "HEAD"].includes(request.method())) return route.continue();
    if (url.origin === api && request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (url.origin === api && request.method() === "GET" && url.pathname === "/api/v1/users/me") {
      return route.fulfill({ status: 200, headers, json: user });
    }
    if (url.origin === api && request.method() === "GET" && paths.some((p) => p === url.pathname)) {
      const path = url.pathname as (typeof paths)[number];
      const authorization = request.headers().authorization ?? "";
      const history = attempts.get(path) ?? [];
      history.push(authorization);
      attempts.set(path, history);
      if (authorization === "Bearer synthetic-old-access") {
        if (++started === paths.length) allStarted.release();
        await allStarted.promise;
        return route.fulfill({ status: 401, headers, json: {} });
      }
      if (authorization === "Bearer synthetic-new-access")
        return route.fulfill({ status: 200, headers, json: data[path] });
    }
    if (
      url.origin === api &&
      request.method() === "POST" &&
      url.pathname === "/api/v1/auth/refresh"
    ) {
      refreshes++;
      expect(request.postDataJSON()).toEqual({ refreshToken: "synthetic-old-refresh" });
      await allUnauthorized.promise;
      return route.fulfill({
        status: 200,
        headers,
        json: { accessToken: "synthetic-new-access", refreshToken: "synthetic-new-refresh" },
      });
    }
    unexpected.push(request.method() + " " + url.origin + url.pathname);
    return route.abort("blockedbyclient");
  });

  await page.goto(site + "/staff/class-management/weekly-schedule");
  await expect(page.getByText("합성 분반", { exact: true })).toBeVisible({ timeout: 15000 });
  expect(refreshes).toBe(1);
  for (const path of paths) {
    expect(attempts.get(path)).toEqual([
      "Bearer synthetic-old-access",
      "Bearer synthetic-new-access",
    ]);
  }
  await expect
    .poll(() =>
      page.evaluate(() => [
        localStorage.getItem("geumjeongyahak.accessToken"),
        localStorage.getItem("geumjeongyahak.refreshToken"),
      ]),
    )
    .toEqual(["synthetic-new-access", "synthetic-new-refresh"]);
  expect(unexpected).toEqual([]);
});

test("SESSION-RETRY-001 rejected refresh removes the previous timetable and requires login", async ({
  context,
  page,
}) => {
  const unexpected = await setup(context, page);
  let lessonQueries = 0;
  let refreshes = 0;
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === site && ["GET", "HEAD"].includes(request.method())) return route.continue();
    if (url.origin === api && request.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (url.origin === api && request.method() === "GET" && url.pathname === "/api/v1/users/me") {
      return route.fulfill({ status: 200, headers, json: user });
    }
    if (url.origin === api && request.method() === "GET" && paths.some((p) => p === url.pathname)) {
      // The query client may retry after credentials have been cleared.
      if (url.pathname === "/api/v1/lessons" && !request.headers().authorization) {
        return route.fulfill({ status: 401, headers, json: {} });
      }
      expect(request.headers().authorization).toBe("Bearer synthetic-old-access");
      if (url.pathname === "/api/v1/lessons" && ++lessonQueries > 1) {
        return route.fulfill({ status: 401, headers, json: {} });
      }
      return route.fulfill({
        status: 200,
        headers,
        json: data[url.pathname as (typeof paths)[number]],
      });
    }
    if (
      url.origin === api &&
      request.method() === "POST" &&
      url.pathname === "/api/v1/auth/refresh"
    ) {
      refreshes++;
      expect(request.postDataJSON()).toEqual({ refreshToken: "synthetic-old-refresh" });
      return route.fulfill({ status: 401, headers, json: { code: "AUTH004" } });
    }
    unexpected.push(request.method() + " " + url.origin + url.pathname);
    return route.abort("blockedbyclient");
  });
  await page.goto(site + "/staff/class-management/weekly-schedule");
  await expect(page.getByText("합성 분반", { exact: true })).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "다음 주" }).click();
  await expect(page.getByText("로그인이 필요합니다.", { exact: true })).toBeVisible();
  await expect(page.getByText("합성 분반", { exact: true })).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(() => [
        localStorage.getItem("geumjeongyahak.accessToken"),
        localStorage.getItem("geumjeongyahak.refreshToken"),
      ]),
    )
    .toEqual([null, null]);
  expect(lessonQueries).toBe(2);
  expect(refreshes).toBe(1);
  await page.getByRole("banner").getByRole("link", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(site + "/login");
  await expect(
    page.getByRole("form", { name: "로그인 폼" }).getByLabel("비밀번호", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("합성 분반", { exact: true })).toHaveCount(0);
  expect(unexpected).toEqual([]);
});
