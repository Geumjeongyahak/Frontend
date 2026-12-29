import { test, expect, type Page } from "@playwright/test";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
test.use({
  serviceWorkers: "block",
  locale: "ko-KR",
  timezoneId: "Asia/Seoul",
  viewport: { width: 1440, height: 960 },
});
test.beforeEach(async ({ context, page }) => {
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.routeWebSocket("**/*", (socket) => socket.close());
});

for (const [id, from, to] of [
  ["R14", "/info", "/info/history"],
  ["R58", "/staff/class-management", "/staff/class-management/weekly-schedule"],
  ["R63", "/staff", "/staff/class-management/weekly-schedule"],
]) {
  test(id + "-route redirects to " + to, async ({ page }) => {
    await page.goto(site + from);
    await expect(page).toHaveURL(site + to);
  });
}

async function submitGuest(page: Page, password: string) {
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill("guest@example.test");
  await form.getByLabel("비밀번호", { exact: true }).fill(password);
  const login = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url() === api + "/api/v1/auth/login",
  );
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  return (await login).status();
}

test("R27-route guest cannot access administrator menu after retry", async ({ page }) => {
  await page.goto(site + "/admin/login");
  await expect(page).toHaveURL(
    (url) =>
      url.origin === site &&
      url.pathname === "/login" &&
      url.searchParams.get("returnTo") === "/admin",
  );
  expect(await submitGuest(page, "WrongExample1!")).toBe(401);
  await expect(page.getByText("입력하신 정보를 다시 확인해주세요.", { exact: true })).toBeVisible();
  expect(await submitGuest(page, "BrowserOnly1!")).toBe(200);
  await expect(page).toHaveURL(site + "/admin/access-denied");
  await expect(
    page.getByRole("heading", { name: "관리자 페이지 접근 권한이 없습니다." }),
  ).toBeVisible();
  await expect(page.getByRole("navigation", { name: "관리자 메뉴" })).toHaveCount(0);
  await page.getByRole("link", { name: "홈으로 돌아가기" }).click();
  await expect(page).toHaveURL(site + "/");
});

test("A02-boundary ignores an external returnTo after successful login", async ({ page }) => {
  const attempts: string[] = [];
  page.on("request", (r) => {
    if (r.isNavigationRequest() && new URL(r.url()).origin !== site)
      attempts.push(new URL(r.url()).origin);
  });
  await page.goto(site + "/login?returnTo=" + encodeURIComponent("https://outside.invalid/"));
  expect(await submitGuest(page, "BrowserOnly1!")).toBe(200);
  await expect(page).toHaveURL(site + "/");
  expect(attempts).toEqual([]);
});
