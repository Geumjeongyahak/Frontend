import { randomUUID } from "node:crypto";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function isolate(context: BrowserContext) {
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await context.routeWebSocket("**/*", (socket) => socket.close());
}

function sidebar(page: Page) {
  return page
    .locator("aside")
    .filter({ has: page.getByRole("heading", { name: "교원", exact: true }) });
}

test("F01 manager sees the admin menu and active sections after navigation", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "navigation-" + randomUUID() + "@example.test";
  const created = await apiRequest(
    "POST",
    "users",
    {
      email,
      password: "BrowserOnly1!",
      role: "MANAGER",
      birthDate: "1990-01-01",
      name: "메뉴관리자",
    },
    admin,
  );
  requireIsolation(created.status === 201);
  const id = (created.data as { id: number }).id;
  requireIsolation(Number.isSafeInteger(id) && id > 0);
  const context = await browser.newContext({ serviceWorkers: "block" });
  try {
    await isolate(context);
    const token = await login(email);
    const page = await context.newPage();
    await page.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token },
    );
    await page.goto(site + "/staff/class-management/weekly-schedule?view=weekly");
    const menu = sidebar(page);
    const button = (name: string) => menu.getByRole("button", { name, exact: true });
    const link = (name: string) => menu.getByRole("link", { name, exact: true });
    await expect(button("관리자")).toBeVisible();
    await expect(button("수업 관리")).toHaveAttribute("aria-expanded", "true");
    await expect(link("시간표")).toHaveAttribute("aria-current", "page");
    await button("관리자").click();
    await expect(link("대시보드")).toHaveAttribute("href", "/admin");
    await button("자료실").click();
    await link("교칙").click();
    await expect(page).toHaveURL(site + "/staff/archive/school-rules");
    await expect(link("교칙")).toHaveAttribute("aria-current", "page");
    await expect(button("관리자")).toHaveAttribute("aria-expanded", "false");
    await expect(button("수업 관리")).toHaveAttribute("aria-expanded", "false");
  } finally {
    await context.close();
    await apiRequest("DELETE", "users/" + id, undefined, admin);
  }
});

test("F01 signed-out visitor has no admin section", async ({ page, context }) => {
  verifyStack();
  await isolate(context);
  await page.goto(site + "/staff/archive/school-rules");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "로그인", exact: true }),
  ).toBeVisible();
  const menu = sidebar(page);
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("button", { name: "관리자", exact: true })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: "교칙", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

for (const width of [390, 769]) {
  test(`F02 email verification header at ${width}px`, async ({ page, context }) => {
    verifyStack();
    await isolate(context);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(site + "/auth/email-verification");
    await expect(page.getByText("메일함을 확인해 주세요")).toBeVisible();
    const header = page.locator("header").first();
    if (width <= 768) await expect(header).toBeHidden();
    else await expect(header).toBeVisible();
    await page.reload();
    await expect(page.getByText("메일함을 확인해 주세요")).toBeVisible();
    if (width <= 768) await expect(header).toBeHidden();
    else await expect(header).toBeVisible();
  });
}

for (const [id, from, to] of [
  ["R14", "/info", "/info/history"],
  ["R28", "/admin/login", "/login?returnTo=%2Fadmin"],
  ["R58", "/staff/class-management", "/staff/class-management/weekly-schedule"],
  ["R63", "/staff", "/staff/class-management/weekly-schedule"],
]) {
  test(`${id} redirect with a query uses the existing destination`, async ({ page, context }) => {
    verifyStack();
    await isolate(context);
    await page.goto(site + from + "?source=synthetic&view=weekly");
    await expect(page).toHaveURL(site + to);
    if (id === "R28") expect(new URL(page.url()).searchParams.get("returnTo")).toBe("/admin");
  });
}
