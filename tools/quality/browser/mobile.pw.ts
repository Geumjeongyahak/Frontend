import { test, expect, type Page } from "@playwright/test";
import { apiRequest } from "./isolated-api";
import { prepareJournal } from "./journal-fixture";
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
  const lessonDate = checkoutFailure ? "2099-06-15" : "2099-06-08";
  const lessonEndDate = checkoutFailure ? "2099-06-16" : "2099-06-09";
  const { admin, email, password, path, read } = await prepareJournal(lessonDate, lessonEndDate);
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

test("PC journal creation, edit and list are reflected in mobile journal", async ({
  page,
  context,
}) => {
  const lessonDate = "2099-06-22";
  const { email, password, initial, path, read } = await prepareJournal(lessonDate, "2099-06-23");
  const site = "http://127.0.0.1:3000";
  const api = "http://127.0.0.1:18080";
  const writes: string[] = [];
  const invalidIdWrites: string[] = [];
  const invalidIdDetailReads: string[] = [];
  let checkingInvalidId = false;

  await context.route("**/*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (
      checkingInvalidId &&
      url.origin === api &&
      req.method() === "GET" &&
      /^\/api\/v1\/daily-schedules\/[^/]+$/.test(url.pathname)
    ) {
      invalidIdDetailReads.push(url.pathname);
    }
    if (
      checkingInvalidId &&
      url.origin === api &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method()) &&
      !url.pathname.startsWith("/api/v1/auth/")
    ) {
      invalidIdWrites.push(req.method() + " " + url.pathname);
    }
    if (
      url.origin === api &&
      url.pathname.startsWith("/api/v1/daily-schedules/") &&
      ["PATCH", "POST", "DELETE"].includes(req.method())
    ) {
      writes.push(req.method() + " " + url.pathname.slice(8));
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

  const list = site + "/staff/class-management/class-journal";
  await page.goto(list + "/new");
  const submit = page.getByRole("button", { name: "수업 일지 제출하기" });
  await expect(submit).toBeEnabled();
  await expect(page.getByLabel("1번 학생 이름", { exact: true })).toHaveValue("테스트학생");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#lesson-1")).toBeEditable();
  await expect(page.getByLabel("1번 학생 출석 상태", { exact: true })).toBeEnabled();
  await submit.click();
  await expect(
    page.getByText("수업 내용을 한 교시 이상 입력해 주세요.", { exact: true }),
  ).toBeVisible();
  expect(writes).toEqual([]);

  await page.locator("#lesson-1").fill("수업 검증");
  const status = page.getByLabel("1번 학생 출석 상태", { exact: true });
  await status.selectOption("LATE");
  await submit.click();
  await expect(page).toHaveURL(list + "/" + initial.dailyScheduleId);
  await expect(page.getByText("수업 검증", { exact: true })).toBeVisible();
  const saved = await read();
  expect(saved.studentAttendances).toMatchObject([{ status: "LATE" }]);
  expect(saved.teacherAttendance?.isCheckedOut).toBe(false);

  const dialogs: string[] = [];
  page.on("dialog", async (dialog) => {
    dialogs.push(dialog.message());
    await dialog.accept();
  });
  await page.getByRole("button", { name: "수정", exact: true }).click();
  await page.locator("textarea").first().fill("수정한 수업");
  await status.selectOption("ABSENT");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByText("수정한 수업", { exact: true })).toBeVisible();
  await expect.poll(() => dialogs).toContain("수업 일지가 수정되었습니다.");
  const updated = await read();
  expect(updated.studentAttendances).toMatchObject([{ status: "ABSENT" }]);
  expect(updated.lessons).toMatchObject([{ note: "수정한 수업" }]);
  expect(updated.teacherAttendance?.isCheckedOut).toBe(false);
  expect(writes).toEqual([
    "POST daily-schedules/journal",
    "PATCH " + path + "/student-attendances",
    "PATCH " + path + "/journal",
    "PATCH " + path + "/student-attendances",
  ]);

  await page.goto(list);
  await expect(
    page.locator('a[href="/staff/class-management/class-journal/' + initial.dailyScheduleId + '"]'),
  ).toBeVisible();
  await test.step("R53-route: teacher list exposes writing without sheet printing", async () => {
    await expect(page.getByRole("link", { name: "새 수업 일지 작성하기" })).toHaveAttribute(
      "href",
      "/staff/class-management/class-journal/new",
    );
    await expect(page.getByRole("button", { name: "수업 일지 출력" })).toHaveCount(0);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(site + "/journal");
  await page
    .getByRole("button", { name: /테스트분반/ })
    .first()
    .click();
  await expect(page.getByText("수정한 수업", { exact: true })).toBeVisible();
  await expect(page.getByText("테스트학생", { exact: true })).toBeVisible();
  await expect(page.getByLabel("테스트학생 출석 상태")).toHaveValue("ABSENT");

  await test.step("R51-invalid-id: invalid routes do not expose the saved detail or write", async () => {
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(list + "/" + initial.dailyScheduleId);
    await expect(page.getByText("수정한 수업", { exact: true })).toBeVisible();
    await expect(page.getByText("테스트학생", { exact: true })).toBeVisible();
    checkingInvalidId = true;
    for (const id of ["invalid-id", "0"]) {
      const detailUrl = list + "/" + id;
      const authenticated = page.waitForRequest(
        (request) =>
          request.method() === "GET" &&
          request.url() === api + "/api/v1/users/me" &&
          request.frame() === page.mainFrame() &&
          request.frame().url() === detailUrl,
      );
      await page.goto(detailUrl);
      const response = await (await authenticated).response();
      expect(response?.status()).toBe(200);
      if (!response) throw new Error("사용자 조회 응답이 없습니다.");
      expect(await response.json()).toMatchObject({ email });
      await expect(page.getByRole("button", { name: "로그아웃", exact: true })).toBeVisible();
      await expect(page.getByText("수업 내용", { exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: "목록", exact: true })).toBeVisible();
      expect(invalidIdDetailReads).toEqual([]);
      expect(invalidIdWrites).toEqual([]);
      await expect(page.getByText("수정한 수업", { exact: true })).toHaveCount(0);
      await expect(page.getByText("테스트학생", { exact: true })).toHaveCount(0);
      await expect(page.getByText("NaN", { exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "수정", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "삭제", exact: true })).toHaveCount(0);
    }
    expect(invalidIdWrites).toEqual([]);
  });
});
