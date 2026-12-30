import { randomUUID } from "node:crypto";
import { expect, test, type Browser } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function adminPage(browser: Browser, token: string) {
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token },
  );
  return { context, page };
}

async function createOwned(path: string, body: object, token: string) {
  const result = await apiRequest("POST", path, body, token);
  const id = (result.data as { id?: number } | null)?.id;
  requireIsolation(
    result.status === 201 && typeof id === "number" && Number.isSafeInteger(id) && id > 0,
  );
  return id;
}

async function deleteOwned(path: string, token: string) {
  const result = await apiRequest("DELETE", path, undefined, token);
  expect([200, 204], "cleanup " + path).toContain(result.status);
}

test("R29 menu changes reset selections and restore the active menu on reload; A08 retains failed input", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID();
  const classroomName = "검증분반-" + suffix;
  const studentName = "검증학생-" + suffix;
  const classroomId = await createOwned(
    "classrooms",
    { name: classroomName, type: "WEEKDAY" },
    admin,
  );
  let context: Awaited<ReturnType<typeof adminPage>>["context"] | undefined;
  try {
    const session = await adminPage(browser, admin);
    context = session.context;
    const { page } = session;
    const menu = page.locator('[aria-label="관리자 메뉴"]');
    const panel = page.locator('[aria-label="분반 상세/수정"]');
    await page.goto(site + "/admin");
    await expect(page.getByRole("heading", { name: "대시보드", exact: true })).toBeVisible();
    await page.getByText("기관 내 수업 분반 관리", { exact: true }).click();
    await expect(page.getByRole("heading", { name: "분반 관리", exact: true })).toBeVisible();
    await page.getByPlaceholder("ID or 분반명 or 유형 or 설명 검색").fill(classroomName);
    await page.getByRole("row", { name: new RegExp(classroomName) }).click();
    await expect(panel).toBeVisible();
    await panel.getByRole("button", { name: "학생 등록" }).click();
    await page
      .getByRole("dialog", { name: "학생 등록" })
      .getByRole("button", { name: "신규 학생 등록" })
      .click();
    const student = page.getByRole("dialog", { name: "신규 학생 등록" });
    await student.getByLabel("이름").fill(studentName);
    await student.getByLabel("연락처").fill("010-1234-5678");
    let attempts = 0;
    await page.route("**/api/v1/students", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      attempts++;
      await route.fulfill({
        status: 503,
        headers: {
          "access-control-allow-origin": site,
          "access-control-allow-credentials": "true",
        },
        json: { message: "격리 학생 저장 실패" },
      });
    });
    const failed = page.waitForResponse(
      (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/api/v1/students",
    );
    await student.getByRole("button", { name: "등록", exact: true }).click();
    const response = await failed;
    expect(response.status()).toBe(503);
    expect(response.request().postDataJSON()).toMatchObject({
      name: studentName,
      phoneNumber: "010-1234-5678",
      classroomIds: [classroomId],
    });
    await expect(page.getByText("격리 학생 저장 실패", { exact: true })).toBeVisible();
    await expect(student.getByLabel("이름")).toHaveValue(studentName);
    await expect(student.getByLabel("연락처")).toHaveValue("010-1234-5678");
    await expect(student.getByRole("button", { name: "등록", exact: true })).toBeEnabled();
    expect(attempts).toBe(1);
    const saved = await apiRequest(
      "GET",
      "students?name=" + encodeURIComponent(studentName),
      undefined,
      admin,
    );
    expect(saved.status).toBe(200);
    expect(saved.data).toEqual([]);
    await student.getByRole("button", { name: "취소" }).click();

    await menu.getByRole("button", { name: "부서 관리", exact: true }).click();
    await expect(page.getByRole("heading", { name: "부서 관리", exact: true })).toBeVisible();
    await expect(panel).toHaveCount(0);
    await menu.getByRole("button", { name: "분반 관리", exact: true }).click();
    await expect(page.getByRole("heading", { name: "분반 관리", exact: true })).toBeVisible();
    await expect(panel).toHaveCount(0);
    await page.getByPlaceholder("ID or 분반명 or 유형 or 설명 검색").fill(classroomName);
    await page.getByRole("row", { name: new RegExp(classroomName) }).click();
    await expect(panel).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "분반 관리", exact: true })).toBeVisible();
    await expect(panel).toHaveCount(0);
    await menu.getByRole("button", { name: "대시보드", exact: true }).click();
    await expect(page.getByRole("heading", { name: "대시보드", exact: true })).toBeVisible();
  } finally {
    try {
      await context?.close();
    } finally {
      await deleteOwned("classrooms/" + classroomId, admin);
    }
  }
});

test("A09 rejects a guest department update and preserves the stored department", async () => {
  verifyStack();
  const admin = await login("admin@example.test");
  const guest = await login("guest@example.test");
  const name = "검증부서-" + randomUUID();
  const id = await createOwned("departments", { name, description: "격리 검증 부서" }, admin);
  try {
    const denied = await apiRequest("PUT", "departments/" + id, { name: "권한 없는 변경" }, guest);
    expect(denied.status).toBe(403);
    const stored = await apiRequest("GET", "departments/" + id, undefined, admin);
    expect(stored.status).toBe(200);
    expect(stored.data).toMatchObject({ id, name, description: "격리 검증 부서" });
  } finally {
    await deleteOwned("departments/" + id, admin);
  }
});
