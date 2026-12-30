import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

const api = "http://127.0.0.1:18080/api/v1";
const site = "http://127.0.0.1:3000";
const password = "BrowserOnly1!";
test.use({
  viewport: { width: 1440, height: 960 },
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  contextOptions: { reducedMotion: "reduce" },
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

test("admin login and classroom roster", async ({
  page,
  context,
  browserName,
  browser,
  locale,
  timezoneId,
  deviceScaleFactor,
}, testInfo) => {
  const digest = (png: Buffer) => createHash("sha256").update(png).digest("hex");
  const screens: {
    name: string;
    actualSha256: string;
    baselineSha256: string | null;
    maxDiffPixelRatio: number | null;
  }[] = [];
  await context.route("**/*", (route) => {
    const origin = new URL(route.request().url()).origin;
    return [site, new URL(api).origin].includes(origin) ? route.continue() : route.abort();
  });
  await page.routeWebSocket("**/*", (socket) => socket.close());
  async function capture(name: string) {
    await page.mouse.move(0, 0);
    await page.evaluate(async () => {
      await document.fonts.ready;
      // A screenshot can otherwise capture the classroom drawer halfway through its slide.
      await Promise.allSettled(
        document
          .getAnimations()
          .filter((animation) => Number.isFinite(animation.effect?.getComputedTiming().endTime))
          .map((animation) => animation.finished),
      );
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    });
    const settings = { animations: "disabled" as const, caret: "hide" as const };
    const actual = await page.screenshot({
      ...settings,
      path: ".quality-results/browser/" + name + ".png",
    });
    const compare = process.env.COMPARE_BASELINE === "1";
    const maxDiffPixelRatio = 0.002;
    if (compare) {
      expect.soft(actual).toMatchSnapshot(name + ".png", { maxDiffPixelRatio });
    }
    screens.push({
      name,
      actualSha256: digest(actual),
      baselineSha256: compare ? digest(readFileSync(testInfo.snapshotPath(name + ".png"))) : null,
      maxDiffPixelRatio: compare ? maxDiffPixelRatio : null,
    });
  }

  await page.goto(site + "/admin/login");
  await expect(page).toHaveURL(
    (url) =>
      url.origin === site &&
      url.pathname === "/login" &&
      url.searchParams.get("returnTo") === "/admin",
  );
  const form = page.getByRole("form", { name: "로그인 폼" });
  await expect(form).toBeVisible();
  expect(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches)).toBe(
    true,
  );
  await capture("login");
  await form.getByLabel("이메일", { exact: true }).fill("admin@example.test");
  await form.getByLabel("비밀번호", { exact: true }).fill(password);
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(site + "/admin");
  const menu = page.getByRole("navigation", { name: "관리자 메뉴" });
  await menu.getByRole("button", { name: "분반 관리", exact: true }).click();
  await page.getByRole("row").filter({ hasText: "테스트분반" }).click();
  await expect(page.getByText("테스트학생", { exact: true })).toBeVisible();
  await capture("classroom");
  testInfo.annotations.push({
    type: "quality-visual",
    description: JSON.stringify({
      browserName,
      browserVersion: browser.version(),
      viewport: page.viewportSize(),
      locale,
      timezoneId,
      deviceScaleFactor,
      screens,
    }),
  });
});
