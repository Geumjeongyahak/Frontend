import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { verifyStack, login, apiRequest, requireIsolation } from "./isolated-api";
test.use({
  serviceWorkers: "block",
  timezoneId: "Asia/Seoul",
  locale: "ko-KR",
  viewport: { width: 1440, height: 960 },
});
test("ADMIN-MENU-001 retains the search and page but resets user details", async ({
  context,
  page,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const term = "검증교원";
  for (const suffix of "가나다라마바사아자차카타") {
    const res = await apiRequest(
      "POST",
      "users",
      {
        name: term + suffix,
        email: randomUUID() + "@example.test",
        password: "BrowserOnly1!",
        birthDate: "1990-01-01",
        role: "VOLUNTEER",
      },
      admin,
    );
    requireIsolation(res.status === 201);
  }
  const site = "http://127.0.0.1:3000",
    api = "http://127.0.0.1:18080";
  const writes: string[] = [];
  await context.route("**/*", (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (
      url.origin === api &&
      url.pathname.startsWith("/api/v1/users") &&
      !["GET", "OPTIONS"].includes(req.method())
    ) {
      writes.push(req.method());
      return route.abort();
    }
    return route.continue();
  });
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.goto(site + "/admin/login");
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill("admin@example.test");
  await form.getByLabel("비밀번호", { exact: true }).fill("BrowserOnly1!");
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "관리자 메뉴" });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const users = menu.getByRole("button", { name: "사용자 관리", exact: true });
  await users.click();
  const search = page.getByPlaceholder("이름 검색");
  await search.fill(term);
  await expect(page.getByRole("row").filter({ hasText: term })).toHaveCount(11);
  await button("2").click();
  const row = page.getByRole("row").filter({ hasText: term });
  await expect(row).toHaveCount(1);
  const name = await row.getByRole("cell").first().innerText();
  const panel = page.locator('[aria-label="사용자 상세/수정"]');
  for (const action of ["수정", "삭제"]) {
    await row.click();
    await panel.getByRole("button", { name: action, exact: true }).click();
    if (action === "수정")
      await expect(panel.getByText("사용자 수정", { exact: true })).toBeVisible();
    else await expect(page.getByRole("dialog")).toContainText("삭제하시겠습니까");
    const departments = menu.getByRole("button", { name: "부서 관리", exact: true });
    await departments.focus();
    await page.keyboard.press("Enter");
    await expect(search).toHaveCount(0);
    await users.click();
    await expect(search).toHaveValue(term);
    await expect(button("2")).toHaveAttribute("aria-current", "page");
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(name);
    await expect(panel).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page.reload();
  await expect(search).toHaveValue("");
  await expect(button("1")).toHaveAttribute("aria-current", "page");
  expect(writes).toEqual([]);
});
