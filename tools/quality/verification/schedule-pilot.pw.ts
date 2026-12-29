import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { verifyStack, login, apiRequest, requireIsolation } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";

test("B01, B02, MENU-lessons and R25: mid-month change and teacher assignment", async ({
  page,
  context,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "schedule-" + randomUUID() + "@example.test";
  const name = "시간표교원";
  const user = await apiRequest(
    "POST",
    "users",
    { email, password: "BrowserOnly1!", name, birthDate: "1990-01-01", role: "VOLUNTEER" },
    admin,
  );
  requireIsolation(user.status === 201);
  const teacher = await login(email);
  const me = await apiRequest("GET", "users/me", undefined, teacher);
  const teacherId = (me.data as { id?: number }).id;
  requireIsolation(me.status === 200 && Number.isSafeInteger(teacherId));
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(students.status === 200 && Array.isArray(students.data));
  const classroomId = students.data
    .find((s) => s.name === "테스트학생")
    ?.classrooms?.find((room: { name: string }) => room.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const before = "월초과목",
    after = "월말과목";
  for (const [title, startAt, endAt] of [
    [before, "2099-06-01", "2099-06-14"],
    [after, "2099-06-15", "2099-06-30"],
  ]) {
    const created = await apiRequest(
      "POST",
      "subjects",
      {
        classroomId,
        name: title,
        dayOfWeek: "MONDAY",
        period: 1,
        startAt,
        endAt,
        startTime: "19:20:00",
        endTime: "20:00:00",
      },
      admin,
    );
    expect(created.status).toBe(201);
    const id = (created.data as { id?: number }).id;
    requireIsolation(Number.isSafeInteger(id));
    const path = "subjects/" + id;
    const assigned = await apiRequest("PATCH", path + "/teacher", { teacherId }, admin);
    expect(assigned.status).toBe(200);
    const saved = await apiRequest("GET", path, undefined, admin);
    expect(saved.data).toMatchObject({ id, teacherId, teacherName: name, name: title });
    const rejected = await apiRequest("PATCH", path + "/teacher", { teacherId: 2147483647 }, admin);
    expect([400, 404, 409, 422]).toContain(rejected.status);
    expect(await apiRequest("GET", path, undefined, admin)).toEqual(saved);
  }
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.addInitScript(
    ({ site, admin, teacher }) => {
      if (location.origin === site)
        localStorage.setItem(
          "geumjeongyahak.accessToken",
          location.pathname === "/admin" ? admin : teacher,
        );
    },
    { site, admin, teacher },
  );
  await page.clock.setFixedTime(new Date("2099-06-08T12:00:00+09:00"));
  await page.goto(site + "/admin");
  await page
    .getByRole("navigation", { name: "관리자 메뉴" })
    .getByRole("button", { name: "수업 관리", exact: true })
    .click();
  const cell = page.getByRole("button").filter({ hasText: after });
  await expect(cell).toContainText(name);
  await expect(cell).not.toContainText(before);
  for (const path of ["/staff/class-management/weekly-schedule", "/schedule"]) {
    const mobile = path === "/schedule";
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 960 });
    await page.clock.setFixedTime(new Date("2099-06-08T12:00:00+09:00"));
    await page.goto(site + path);
    await expect(page.getByText(before, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(after, { exact: true })).toHaveCount(0);
    await page.clock.setFixedTime(new Date("2099-06-15T12:00:00+09:00"));
    await page.reload();
    await expect(page.getByText(after, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(before, { exact: true })).toHaveCount(0);
  }
  // Synthetic weekly response exercises the badge only. No exchange is persisted.
  await page.route(api + "/api/v1/lessons?**", (route) =>
    route.fulfill({
      json: [
        {
          classroomId,
          date: "2099-06-15",
          period: 1,
          teacherName: name,
          subjectName: after,
          isExchanged: true,
          exchangedLessonDate: "2099-06-22",
        },
      ],
    }),
  );
  await page.reload();
  await expect(page.getByText("교환", { exact: true }).first()).toBeVisible();
});
