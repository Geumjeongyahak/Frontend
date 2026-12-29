import { test, expect } from "@playwright/test";
import { verifyStack } from "./isolated-api";

test.use({ serviceWorkers: "block", timezoneId: "Asia/Seoul", locale: "ko-KR" });

for (const count of [200, 201]) {
  test(
    "SCHEDULE-COPY-004 submits at most 200 displayed periods: " + count,
    async ({ page, context }) => {
      verifyStack();
      const site = "http://127.0.0.1:3000",
        api = "http://127.0.0.1:18080";
      const headers = {
        "Access-Control-Allow-Origin": site,
        "Access-Control-Allow-Credentials": "true",
      };
      const target = { startAt: "2099-04-01", endAt: "2099-04-30" };
      const rooms = Array.from({ length: 14 }, (_, i) => ({
        id: i + 1,
        name: "분반 " + (i + 1),
        type: "WEEKDAY",
      }));
      const subjects = Array.from({ length: count }, (_, i) => ({
        id: i + 1,
        name: "검증과목" + (i + 1),
        classroomId: Math.floor(i / 15) + 1,
        dayOfWeek: ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"][
          Math.floor((i % 15) / 3)
        ],
        period: (i % 3) + 1,
        startTime: "19:00",
        endTime: "20:00",
        startAt: "2099-03-01",
        endAt: "2099-03-31",
        isActive: true,
      }));
      const copies: unknown[] = [];
      let refreshed = false;
      await context.route("**/*", (route) => {
        const request = route.request(),
          url = new URL(request.url());
        if (![site, api].includes(url.origin)) return route.abort();
        if (url.origin === api) {
          if (request.method() === "GET" && url.pathname === "/api/v1/classrooms")
            return route.fulfill({
              headers,
              json: { content: rooms, totalElements: rooms.length, totalPages: 1 },
            });
          if (request.method() === "GET" && url.pathname === "/api/v1/subjects") {
            if (copies.length) refreshed = true;
            return route.fulfill({ headers, json: subjects });
          }
          if (request.method() === "POST" && url.pathname === "/api/v1/subjects/copy") {
            copies.push(request.postDataJSON());
            return route.fulfill({
              status: 201,
              headers,
              json: { copiedCount: count, subjects: [] },
            });
          }
        }
        return route.continue();
      });
      await page.routeWebSocket("**/*", (socket) => socket.close());
      await page.clock.setFixedTime(new Date("2099-03-15T12:00:00+09:00"));
      await page.goto(site + "/admin/login");
      const form = page.getByRole("form", { name: "로그인 폼" });
      await form.getByLabel("이메일", { exact: true }).fill("admin@example.test");
      await form.getByLabel("비밀번호", { exact: true }).fill("BrowserOnly1!");
      await form.getByRole("button", { name: "로그인", exact: true }).click();
      await page
        .getByRole("navigation", { name: "관리자 메뉴" })
        .getByRole("button", { name: "수업 관리", exact: true })
        .click();
      await expect(page.getByText("검증과목" + count, { exact: true }).first()).toBeVisible();
      await page.getByRole("button", { name: "시간표 설정", exact: true }).click();
      await page.getByRole("button", { name: "시간표 복사", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "시간표 복사" });
      await dialog.getByRole("button", { name: "복사", exact: true }).click();
      if (count === 201) {
        await expect(dialog.getByRole("alert")).toContainText(
          "한 번에 200개까지 복사할 수 있습니다. 지금은 201개입니다.",
        );
        await expect(dialog).toBeVisible();
        expect(copies).toEqual([]);
      } else {
        await expect(dialog).toHaveCount(0);
        await expect.poll(() => refreshed).toBe(true);
        expect(copies).toEqual([{ ...target, subjectIds: subjects.map((x) => x.id) }]);
      }
    },
  );
}
