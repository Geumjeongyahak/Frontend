import { test, expect } from "@playwright/test";

const api = "http://127.0.0.1:18080/api/v1";
const site = "http://127.0.0.1:3000";
const password = "BrowserOnly1!";
test.use({
  viewport: { width: 1440, height: 960 },
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  reducedMotion: "reduce",
  serviceWorkers: "block",
  deviceScaleFactor: 1,
});

test("guest may sign in but cannot read students", async ({ request }) => {
  const login = await request.post(api + "/auth/login", {
    data: { email: "guest@example.test", password },
    maxRedirects: 0,
  });
  expect(login.ok()).toBeTruthy();
  const { accessToken } = await login.json();
  expect(accessToken).toBeTruthy();
  const students = await request.get(api + "/students", {
    headers: { Authorization: "Bearer " + accessToken },
    maxRedirects: 0,
  });
  expect(students.status()).toBe(403);
});

test("admin login and classroom roster", async ({ page, context }) => {
  await context.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [site, new URL(api).origin].includes(origin) ? route.continue() : route.abort();
  });
  await page.routeWebSocket("**/*", (socket) => socket.close());
  async function capture(name: string) {
    await page.evaluate(() => document.fonts.ready);
    const settings = { animations: "disabled" as const, caret: "hide" as const };
    if (process.env.COMPARE_BASELINE === "1") {
      await expect(page).toHaveScreenshot(name + ".png", { ...settings, maxDiffPixelRatio: 0.002 });
    }
    await page.screenshot({ ...settings, path: ".quality-results/browser/" + name + ".png" });
  }
  await page.goto(site + "/admin/login");
  await expect(page.locator("#admin-login-email")).toBeVisible();
  await capture("login");
  await page.locator("#admin-login-email").fill("admin@example.test");
  await page.locator("#admin-login-password").fill(password);
  await page.locator("button[type=submit]").click();
  await expect(page).toHaveURL(site + "/admin");
  await page.getByRole("button", { name: "분반 관리", exact: true }).first().click();
  await expect(page.getByText("테스트분반", { exact: true }).first()).toBeVisible();
  await capture("classroom");
  await page.getByRole("row").filter({ hasText: "테스트분반" }).first().click();
  await expect(page.getByText("테스트학생", { exact: true }).first()).toBeVisible();
});
