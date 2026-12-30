import { randomUUID } from "node:crypto";
import { expect, test, type Page, type Response } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

function matches(response: Response, method: string, path: string) {
  return (
    response.request().method() === method && new URL(response.url()).pathname === "/api/v1/" + path
  );
}

async function submit(page: Page, method: string, path: string, click: () => Promise<void>) {
  const pending = page.waitForResponse((response) => matches(response, method, path));
  await click();
  const response = await pending;
  expect(response.ok(), method + " " + path).toBe(true);
  return response;
}

async function created(response: Response) {
  const data = (await response.json()) as { id: number };
  requireIsolation(Number.isSafeInteger(data.id) && data.id > 0);
  return data.id;
}

test("organization administration preserves associations and permission retries", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const guest = await login("guest@example.test");
  const suffix = randomUUID();
  const departmentName = "검증부서-" + suffix;
  const classroomName = "검증분반-" + suffix;
  const studentName = "검증학생-" + suffix;
  const userName = "검증교원-" + suffix;
  const email = "organization-" + suffix + "@example.test";
  const owned: { path: string; id: number }[] = [];
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  async function session(token: string) {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (ws) => ws.close());
    await page.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token },
    );
    return page;
  }
  async function remember(path: string, response: Response) {
    const id = await created(response);
    owned.push({ path, id });
    return id;
  }
  let failed = false;
  try {
    const denied = await session(guest);
    await denied.goto(site + "/admin");
    await expect(denied).toHaveURL(/\/admin\/access-denied/);
    expect((await apiRequest("GET", "users", undefined, guest)).status).toBe(403);
    await denied.close();

    const page = await session(admin);
    await page.goto(site + "/admin");
    await page.getByRole("button", { name: "부서 관리", exact: true }).click();
    await page.getByRole("button", { name: "신규 개설" }).click();
    const department = page.getByRole("dialog", { name: "부서 생성" });
    await department.getByLabel("이름").fill(departmentName);
    await department.getByLabel("설명").fill("격리 검증 부서");
    const departmentId = await remember(
      "departments",
      await submit(page, "POST", "departments", () =>
        department.getByRole("button", { name: "생성" }).click(),
      ),
    );
    await expect(department).toHaveCount(0);
    expect(await read<{ name: string }>("departments/" + departmentId, admin)).toMatchObject({
      name: departmentName,
    });

    await page.getByRole("button", { name: "분반 관리", exact: true }).click();
    await page.getByRole("button", { name: "신규 개설" }).click();
    const classroom = page.getByRole("dialog", { name: "분반 생성" });
    await classroom.getByLabel("이름").fill(classroomName);
    const classroomId = await remember(
      "classrooms",
      await submit(page, "POST", "classrooms", () =>
        classroom.getByRole("button", { name: "생성" }).click(),
      ),
    );
    await expect(classroom).toHaveCount(0);
    expect(await read<{ name: string }>("classrooms/" + classroomId, admin)).toMatchObject({
      name: classroomName,
    });
    await page.getByPlaceholder("ID or 분반명 or 유형 or 설명 검색").fill(classroomName);
    await page.getByRole("row", { name: new RegExp(classroomName) }).click();
    const classPanel = page.locator('[aria-label="분반 상세/수정"]');
    await classPanel.getByRole("button", { name: "학생 등록" }).click();
    const picker = page.getByRole("dialog", { name: "학생 등록" });
    await picker.getByRole("button", { name: "신규 학생 등록" }).click();
    const student = page.getByRole("dialog", { name: "신규 학생 등록" });
    await student.getByLabel("이름").fill(studentName);
    const studentId = await remember(
      "students",
      await submit(page, "POST", "students", () =>
        student.getByRole("button", { name: "등록", exact: true }).click(),
      ),
    );
    await expect(classPanel.getByText(studentName, { exact: true })).toBeVisible();
    const studentDetail = await read<{ classrooms: { id: number }[] }>(
      "students/" + studentId,
      admin,
    );
    expect(studentDetail.classrooms.map((item) => item.id)).toContain(classroomId);

    await page.getByRole("button", { name: "사용자 관리", exact: true }).click();
    await page.getByRole("button", { name: "신규 생성" }).click();
    const user = page.getByRole("dialog", { name: "사용자 생성" });
    await user.getByLabel("이름").fill(userName);
    await user.getByLabel("이메일").fill(email);
    await user.getByLabel("비밀번호", { exact: true }).fill("BrowserOnly1!");
    await user.getByLabel("비밀번호 확인").fill("BrowserOnly1!");
    await user.getByLabel("생년월일").fill("1990-01-01");
    await user.getByLabel("분반").selectOption(String(classroomId));
    const userId = await remember(
      "users",
      await submit(page, "POST", "users", () => user.getByRole("button", { name: "생성" }).click()),
    );
    await expect(user).toHaveCount(0);
    await page.getByPlaceholder("이름 검색").fill(userName);
    await page.getByRole("row", { name: new RegExp(userName) }).click();
    const panel = page.locator('[aria-label="사용자 상세/수정"]');
    await panel.getByRole("button", { name: "수정" }).click();
    await panel.getByLabel("부서").selectOption(String(departmentId));
    await submit(page, "PATCH", "users/" + userId, () =>
      panel.getByRole("button", { name: "저장" }).click(),
    );
    await expect(panel.getByRole("button", { name: "수정" })).toBeVisible();
    const detail = await read<{
      departmentId?: number;
      department?: { id: number };
      classroomId?: number;
      classroom?: { id: number };
    }>("users/" + userId, admin);
    expect(detail.departmentId ?? detail.department?.id).toBe(departmentId);
    expect(detail.classroomId ?? detail.classroom?.id).toBe(classroomId);

    await panel.getByRole("button", { name: "수정" }).click();
    const permissionPath = "users/" + userId + "/permissions";
    let attempts = 0;
    await page.route("**/api/v1/" + permissionPath, async (route) => {
      if (route.request().method() === "POST" && ++attempts === 1) {
        await route.fulfill({
          status: 503,
          headers: {
            "access-control-allow-origin": site,
            "access-control-allow-credentials": "true",
          },
          json: { message: "격리 검증 실패" },
        });
      } else {
        await route.continue();
      }
    });
    await expect(panel.getByRole("button", { name: "권한 추가" })).toBeEnabled();
    const failed = page.waitForResponse((response) => matches(response, "POST", permissionPath));
    await panel.getByRole("button", { name: "권한 추가" }).click();
    expect((await failed).status()).toBe(503);
    await expect(page.getByText("격리 검증 실패", { exact: true })).toBeVisible();
    await expect(panel.getByRole("button", { name: "권한 추가" })).toBeEnabled();
    expect(await read<unknown[]>(permissionPath, admin)).toEqual([]);
    const granted = await submit(page, "POST", permissionPath, () =>
      panel.getByRole("button", { name: "권한 추가" }).click(),
    );
    const permission = granted.request().postDataJSON() as { permissionCode: string };
    expect(permission.permissionCode).toBe("user:manage:*");
    await expect
      .poll(async () =>
        (await read<{ permissionCode: string }[]>(permissionPath, admin)).map(
          (item) => item.permissionCode,
        ),
      )
      .toContain(permission.permissionCode);
    expect(attempts).toBe(2);
    await submit(page, "DELETE", permissionPath, () =>
      panel.getByRole("button", { name: "제거", exact: true }).click(),
    );
    await expect.poll(async () => await read<unknown[]>(permissionPath, admin)).toEqual([]);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    const failures: string[] = [];
    try {
      await context.close();
    } catch {
      failures.push("context close failed");
    }
    for (const item of owned.reverse()) {
      const path = item.path + "/" + item.id;
      try {
        if (item.path === "users") {
          // User deletion is soft. Release the department first to remove its foreign key.
          const release = await apiRequest("DELETE", path + "/department", undefined, admin);
          if (release.status < 200 || release.status >= 300) {
            failures.push(path + "/department: " + release.status);
            continue;
          }
        }
        const result = await apiRequest("DELETE", path, undefined, admin);
        if (result.status < 200 || result.status >= 300) failures.push(path + ": " + result.status);
      } catch {
        failures.push(path + ": request failed");
      }
    }
    if (failed && failures.length) {
      test.info().annotations.push({ type: "cleanup", description: failures.join(", ") });
    } else if (!failed) {
      expect(failures, "synthetic cleanup").toEqual([]);
    }
  }
});
