import { test, expect } from "@playwright/test";
import { verifyStack, login, apiRequest, requireIsolation } from "../browser/isolated-api";
import { randomUUID } from "node:crypto";
test("F01 staff class to archive and back", async ({ page, context }) => {
  verifyStack();
  const site = "http://127.0.0.1:3000",
    api = "http://127.0.0.1:18080";
  const admin = await login("admin@example.test");
  const email = "menu-" + randomUUID() + "@example.test";
  const created = await apiRequest(
    "POST",
    "users",
    {
      email,
      password: "BrowserOnly1!",
      role: "VOLUNTEER",
      birthDate: "1990-01-01",
      name: "메뉴교원",
    },
    admin,
  );
  requireIsolation(created.status === 201);
  const teacher = await login(email);
  await context.route("**/*", (r) =>
    [site, api].includes(new URL(r.request().url()).origin) ? r.continue() : r.abort(),
  );
  await page.routeWebSocket("**/*", (ws) => ws.close());
  for (const [token, allowed] of [
    [teacher, false],
    [admin, true],
  ] as const) {
    await page.goto(site + "/admin/login");
    await page.evaluate((t) => localStorage.setItem("geumjeongyahak.accessToken", t), token);
    await page.goto(site + "/staff/class-management/weekly-schedule");
    const sidebar = page
      .locator("aside")
      .filter({ has: page.getByRole("heading", { name: "교원", exact: true }) });
    const menu = (name: string) => sidebar.getByRole("button", { name, exact: true });
    const item = (name: string) => sidebar.getByRole("link", { name, exact: true });
    await expect(page.getByText("주중 시간표", { exact: true }).first()).toBeVisible();
    await expect(menu("관리자")).toHaveCount(allowed ? 1 : 0);
    await expect(item("시간표")).toHaveAttribute("aria-current", "page");
    await menu("자료실").click();
    await item("교칙").click();
    await expect(page).toHaveURL(site + "/staff/archive/school-rules");
    await expect(item("교칙")).toHaveAttribute("aria-current", "page");
    await expect(menu("수업 관리")).toHaveAttribute("aria-expanded", "false");
    await menu("수업 관리").click();
    await item("시간표").click();
    await expect(page).toHaveURL(site + "/staff/class-management/weekly-schedule");
    await expect(item("시간표")).toHaveAttribute("aria-current", "page");
    await expect(menu("자료실")).toHaveAttribute("aria-expanded", "false");
  }
});
