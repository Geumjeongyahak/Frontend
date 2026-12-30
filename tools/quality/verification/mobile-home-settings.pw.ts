import { expect, test } from "@playwright/test";
import { login, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

test("R26 and E03-boundary show a subscription error after permission is granted", async ({
  browser,
}) => {
  verifyStack();
  const token = await login("admin@example.test");
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "allow",
  });
  let configFailures = 0;
  let subscriptionWrites = 0;
  const headers = {
    "Access-Control-Allow-Origin": site,
    "Access-Control-Allow-Credentials": "true",
  };
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (url.origin === api && url.pathname === "/admin/push/config" && request.method() === "GET") {
      configFailures++;
      return route.fulfill({ status: 503, json: { message: "Synthetic failure" }, headers });
    }
    if (
      url.origin === api &&
      url.pathname === "/api/v1/push/subscriptions" &&
      request.method() === "POST"
    ) {
      subscriptionWrites++;
      return route.abort();
    }
    return route.continue();
  });
  await context.addInitScript(
    ({ site, token }) => {
      if (location.origin !== site) return;
      localStorage.setItem("geumjeongyahak.accessToken", token);
      let permission: NotificationPermission = "default";
      Object.defineProperty(Notification, "permission", {
        configurable: true,
        get: () => permission,
      });
      Object.defineProperty(Notification, "requestPermission", {
        configurable: true,
        value: async () => {
          permission = "granted";
          return permission;
        },
      });
      Object.defineProperty(navigator.permissions, "query", {
        configurable: true,
        value: async () => ({ state: "denied" }),
      });
    },
    { site, token },
  );
  try {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (socket) => socket.close());
    await page.goto(site + "/settings");
    await expect(page.getByRole("heading", { name: "환경 설정" })).toBeVisible();
    const notification = page.getByRole("checkbox", { name: "알림 허용" });
    const location = page.getByRole("checkbox", { name: "위치 권한 허용" });
    await expect(notification).not.toBeChecked();
    await expect(location).not.toBeChecked();
    await location.click();
    await expect(page.getByText(/위치 권한이 차단되어 있습니다/)).toBeVisible();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await notification.click();
    await expect.poll(() => configFailures).toBeGreaterThan(0);
    await expect(
      page.getByText("알림 구독 설정에 실패했습니다. 잠시 후 다시 시도해 주세요."),
    ).toBeVisible();
    await expect(notification).toBeChecked();
    expect(subscriptionWrites).toBe(0);
    expect(
      await page.evaluate(() => localStorage.getItem("geumjeongyahak:pwa-push-token")),
    ).toBeNull();
    await expect(page.getByText(/알림 구독이 완료/)).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("R20 displays desktop summaries and mobile attendance for a synthetic member", async ({
  browser,
}) => {
  verifyStack();
  const token = await login("admin@example.test");
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await context.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token },
  );
  try {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (socket) => socket.close());
    await page.goto(site);
    for (const name of ["공지사항", "주간 일정", "교학회의록", "행사 사진"]) {
      await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText("안녕하세요,", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "이번주 일정" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "시간표 보기" })).toBeVisible();
    await expect(
      page.getByText(/^(오늘의 수업|오늘은 수업이 없습니다)$/).filter({ visible: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "일정 보기 전환" }).click();
    await expect(page.getByText("나의 일정", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "알림함 열기" }).click();
    await expect(page).toHaveURL(site + "/notifications");
  } finally {
    await context.close();
  }
});
