import { test, expect } from "@playwright/test";
import { apiRequest } from "../browser/isolated-api";
import { prepareJournal } from "../browser/journal-fixture";

test.use({ serviceWorkers: "block", locale: "ko-KR", timezoneId: "Asia/Seoul" });

for (const checkedOut of [false, true]) {
  test(
    "R16 mobile journal submission " + (checkedOut ? "after checkout" : "with checkout"),
    async ({ page, context }) => {
      const lessonDate = checkedOut ? "2099-07-13" : "2099-07-06";
      const lessonEndDate = checkedOut ? "2099-07-14" : "2099-07-07";
      const { admin, email, password, path, read } = await prepareJournal(
        lessonDate,
        lessonEndDate,
      );

      // The server uses its real clock for checkout. The browser date is fixed separately.
      const corrected = await apiRequest(
        "PATCH",
        path + "/teacher-attendance/adjustment",
        {
          status: "PRESENT",
          attendedAt: "2020-06-22T19:20:00",
          checkedOutAt: checkedOut ? "2020-06-22T20:00:00" : null,
        },
        admin,
      );
      expect(corrected.status).toBe(200);
      expect((await read()).teacherAttendance?.isCheckedOut).toBe(checkedOut);

      const site = "http://127.0.0.1:3000";
      const api = "http://127.0.0.1:18080";
      const writes: string[] = [];
      const responses: number[] = [];
      await context.route("**/*", async (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (![site, api].includes(url.origin)) return route.abort();
        if (
          url.origin === api &&
          url.pathname.startsWith("/api/v1/daily-schedules/") &&
          ["POST", "PATCH", "DELETE"].includes(request.method())
        ) {
          writes.push(request.method() + " " + url.pathname.slice(8));
        }
        return route.continue();
      });
      page.on("response", (response) => {
        const url = new URL(response.url());
        if (
          url.origin === api &&
          url.pathname.startsWith("/api/v1/daily-schedules/") &&
          ["POST", "PATCH", "DELETE"].includes(response.request().method())
        ) {
          responses.push(response.status());
        }
      });
      await page.routeWebSocket("**/*", (socket) => socket.close());
      await page.clock.setFixedTime(new Date(lessonDate + "T19:45:00+09:00"));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(site + "/login");
      const form = page.getByRole("form", { name: "로그인 폼" });
      await form.getByLabel("이메일", { exact: true }).fill(email);
      await form.getByLabel("비밀번호", { exact: true }).fill(password);
      await form.getByRole("button", { name: "로그인", exact: true }).click();
      await expect(page).toHaveURL(site + "/");
      await page.goto(site + "/journal/write");

      const note = page.locator("#mobile-journal-lesson-1");
      await expect(note).toBeEditable();
      await note.fill("모바일 정상 제출 검증");
      await page.getByLabel("테스트학생 출석 상태").selectOption("LATE");
      await page.getByRole("button", { name: "제출", exact: true }).click();
      await expect(page).toHaveURL(site + "/");

      const expectedWrites = [
        "POST daily-schedules/journal",
        "PATCH " + path + "/student-attendances",
        ...(checkedOut ? [] : ["PATCH " + path + "/teacher-attendance/check-out"]),
      ];
      expect(writes).toEqual(expectedWrites);
      expect(responses).toEqual(expectedWrites.map(() => 200));
      const saved = await read();
      expect(saved.lessons).toMatchObject([{ note: "모바일 정상 제출 검증" }]);
      expect(saved.studentAttendances).toMatchObject([{ status: "LATE" }]);
      expect(saved.teacherAttendance?.isCheckedOut).toBe(true);
      expect(saved.teacherAttendance?.checkedOutAt).toBeTruthy();
      if (checkedOut) {
        expect(saved.teacherAttendance?.checkedOutAt).toBe("2020-06-22T20:00:00");
      } else {
        expect(
          saved.teacherAttendance?.checkedOutAt?.localeCompare("2020-06-22T19:20:00") ?? -1,
        ).toBeGreaterThanOrEqual(0);
      }
    },
  );
}
