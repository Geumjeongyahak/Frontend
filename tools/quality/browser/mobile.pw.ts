import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { verifyStack, apiRequest, login, requireIsolation } from "./isolated-api";
import type { DailyScheduleDetailResponseDto } from "../../../api/dailySchedule/dailySchedule.dto";
test.use({ serviceWorkers: "block", locale: "ko-KR", timezoneId: "Asia/Seoul" });

test("JOURNAL-PARTIAL-001 and ATTENDANCE-CHECKOUT-001 retry and checked-out edit", async ({
  page,
}) => {
  await verifyPartialSave(page, "attendance");
});
test("JOURNAL-PARTIAL-001 retry after checkout failure", async ({ page }) => {
  await verifyPartialSave(page, "checkout");
});
async function verifyPartialSave(page: Page, failure: "attendance" | "checkout") {
  const context = page.context();
  const checkoutFailure = failure === "checkout";
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "teacher-" + randomUUID() + "@example.test";
  const password = "BrowserOnly1!";
  const user = await apiRequest(
    "POST",
    "users",
    { email, password, name: "일지교원", birthDate: "1990-01-01", role: "VOLUNTEER" },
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
    ?.classrooms?.find((c: { name: string }) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));

  const lessonDate = checkoutFailure ? "2099-06-15" : "2099-06-08";

  const subject = await apiRequest(
    "POST",
    "subjects",
    {
      teacherId,
      classroomId,
      name: "모바일검증",
      startAt: lessonDate,
      endAt: checkoutFailure ? "2099-06-16" : "2099-06-09",
      dayOfWeek: "MONDAY",
      period: 1,
      startTime: "19:20:00",
      endTime: "20:00:00",
    },
    admin,
  );
  expect(subject.status).toBe(201);
  const read = async () => {
    const r = await apiRequest(
      "GET",
      "daily-schedules/detail?classroomId=" + classroomId + "&lessonDate=" + lessonDate,
      undefined,
      admin,
    );
    expect(r.status).toBe(200);
    return r.data as DailyScheduleDetailResponseDto;
  };
  const initial = await read();
  expect(initial.lessons).toHaveLength(1);

  const path = "daily-schedules/" + initial.dailyScheduleId;
  const adjusted = await apiRequest(
    "PATCH",
    path + "/teacher-attendance/adjustment",
    { status: "PRESENT", attendedAt: lessonDate + "T19:20:00", checkedOutAt: null },
    admin,
  );
  expect(adjusted.status).toBe(200);
  const site = "http://127.0.0.1:3000",
    api = "http://127.0.0.1:18080";
  const writes: string[] = [];
  const failedEndpoint = checkoutFailure ? "/teacher-attendance/check-out" : "/student-attendances";
  const failureMessage = checkoutFailure ? "퇴근 저장 실패" : "출석 저장 실패";
  let injectFailure = true;
  await context.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (
      url.origin === api &&
      url.pathname.startsWith("/api/v1/daily-schedules/") &&
      ["PATCH", "POST"].includes(req.method())
    ) {
      writes.push(req.method() + " " + url.pathname.slice(8));
      if (injectFailure && url.pathname.endsWith(failedEndpoint))
        return route.fulfill({
          status: 500,
          json: { message: failureMessage },
          headers: {
            "Access-Control-Allow-Origin": site,
            "Access-Control-Allow-Credentials": "true",
          },
        });
    }
    return route.continue();
  });
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.clock.setFixedTime(new Date(lessonDate + "T19:45:00+09:00"));
  await page.goto(site + "/login");
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill(email);
  await form.getByLabel("비밀번호", { exact: true }).fill(password);
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  await expect(page).toHaveURL(site + "/");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(site + "/journal/write");
  const note = page.locator("#mobile-journal-lesson-1");
  await expect(note).toBeEditable();
  await note.fill("부분 저장 확인");
  await page.getByLabel("테스트학생 출석 상태").selectOption("ABSENT");
  const submit = page.getByRole("button", { name: "제출", exact: true });
  const journal = () =>
    page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url() === api + "/api/v1/daily-schedules/journal",
      { timeout: 7000 },
    );
  const first = journal();
  await submit.click();
  expect((await first).status()).toBe(200);
  await expect(page.getByText(failureMessage, { exact: true })).toBeVisible();
  const saved = await read();
  expect(saved.lessons).toMatchObject([{ note: "부분 저장 확인" }]);
  await expect(note).toHaveValue("부분 저장 확인");
  if (checkoutFailure) {
    expect(saved.studentAttendances).toMatchObject([{ status: "ABSENT" }]);
    expect(saved.teacherAttendance?.status).toBe("PRESENT");
    expect(saved.teacherAttendance?.isCheckedOut).toBe(false);
    await expect(page.getByLabel("테스트학생 출석 상태")).toHaveValue("ABSENT");
  }
  const retry = journal();
  await submit.click();
  expect((await retry).status()).toBe(409);
  await expect(submit).toBeEnabled();
  expect(writes).toEqual([
    "POST daily-schedules/journal",
    "PATCH " + path + "/student-attendances",
    ...(checkoutFailure ? ["PATCH " + path + "/teacher-attendance/check-out"] : []),
    "POST daily-schedules/journal",
  ]);
  await expect(page).toHaveURL(site + "/journal/write");
  await expect(page.getByText("제출이 완료되었습니다.")).toHaveCount(0);
  expect(await read()).toEqual(saved);
  if (checkoutFailure) return;

  // Start the edit with a persisted checkout, then use real attendance writes.
  injectFailure = false;
  const checkout = await apiRequest(
    "PATCH",
    path + "/teacher-attendance/adjustment",
    {
      status: "PRESENT",
      attendedAt: lessonDate + "T19:20:00",
      checkedOutAt: lessonDate + "T20:00:00",
    },
    admin,
  );
  expect(checkout.status).toBe(200);
  expect((await read()).teacherAttendance?.isCheckedOut).toBe(true);
  await page.clock.setFixedTime(new Date(lessonDate + "T20:15:00+09:00"));
  await page.reload();
  await expect(note).toHaveValue("부분 저장 확인");
  await page.getByRole("button", { name: "수정", exact: true }).last().click();
  await note.fill("퇴근 후 수정");
  await page.getByLabel("테스트학생 출석 상태").selectOption("ABSENT");
  writes.length = 0;
  await submit.click();
  await expect(page).toHaveURL(site + "/");
  expect(writes).toEqual(["PATCH " + path + "/journal", "PATCH " + path + "/student-attendances"]);
  const result = await read();
  expect(result.lessons).toMatchObject([{ note: "퇴근 후 수정" }]);
  expect(result.studentAttendances).toMatchObject([{ status: "ABSENT" }]);
  expect(result.teacherAttendance?.isCheckedOut).toBe(true);
}
