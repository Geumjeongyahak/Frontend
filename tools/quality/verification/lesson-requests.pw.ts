import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { verifyStack, apiRequest, login, requireIsolation } from "../browser/isolated-api";
import type { LessonSummaryResponseDto } from "@fsd/entities/learning/lesson";

const site = "http://127.0.0.1:3000",
  api = "http://127.0.0.1:18080";

async function teacher(name: string, admin: string) {
  const email = "request-" + randomUUID() + "@example.test";
  const created = await apiRequest(
    "POST",
    "users",
    { email, password: "BrowserOnly1!", name, birthDate: "1990-01-01", role: "VOLUNTEER" },
    admin,
  );
  requireIsolation(created.status === 201);
  const token = await login(email);
  const me = await apiRequest("GET", "users/me", undefined, token);
  const id = (me.data as { id?: number })?.id;
  requireIsolation(me.status === 200 && typeof id === "number");
  return { id, name, token };
}

async function change(method: "PATCH" | "POST", path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201], method + " " + path + " returned " + result.status).toContain(result.status);
  return result.data as { id: number; status: string };
}

test("B07 B08 review outcomes and weekly schedule re-entry", async ({ page, context }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const owner = await teacher("신청교원", admin);
  const other = await teacher("제안교원", admin);
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(students.status === 200 && Array.isArray(students.data));
  const classroomId = students.data
    .find((s) => s.name === "테스트학생")
    ?.classrooms?.find((c: { name: string }) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const dates = ["2099-06-01", "2099-06-08", "2099-06-15", "2099-06-22", "2099-06-29"];
  for (const [i, date] of dates.entries()) {
    const endAt = new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
    await change("POST", "subjects", admin, {
      classroomId,
      teacherId: i === 1 ? other.id : owner.id,
      name: "검증과목" + (i + 1),
      dayOfWeek: "MONDAY",
      period: 1,
      startAt: date,
      endAt,
      startTime: "19:20:00",
      endTime: "20:00:00",
    });
  }
  const lessons = async () => {
    const r = await apiRequest(
      "GET",
      "lessons?from=2099-06-01&to=2099-06-30",
      undefined,
      owner.token,
    );
    requireIsolation(r.status === 200 && Array.isArray(r.data));
    return (r.data as LessonSummaryResponseDto[])
      .filter((l) => l.classroomId === classroomId)
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  };
  const baseline = await lessons();
  expect(baseline.map((l) => l.date)).toEqual(dates);
  const exchanges = "lesson-exchange-requests",
    absences = "absence-requests";
  const exchange = (i: number) =>
    change("POST", exchanges, owner.token, {
      lessonDate: dates[i],
      title: "교환 신청",
      content: "검증 신청",
    });
  const absence = (i: number) =>
    change("POST", absences, owner.token, {
      lessonDate: dates[i],
      title: "결강 신청",
      reason: "검증 사유",
    });
  const rejected = await exchange(2);
  expect(
    (await change("PATCH", exchanges + "/" + rejected.id + "/reject", admin, { note: "교환 반려" }))
      .status,
  ).toBe("REJECTED");
  const denied = await absence(3);
  expect(
    (await change("PATCH", absences + "/" + denied.id + "/reject", admin, { note: "결강 반려" }))
      .status,
  ).toBe("REJECTED");
  expect(await lessons()).toEqual(baseline);
  const request = await exchange(0);
  expect(request.status).toBe("PENDING");
  const path = exchanges + "/" + request.id;
  expect((await change("PATCH", path + "/approve", admin)).status).toBe("APPROVED");
  const proposal = await change("POST", path + "/proposals", other.token, {
    lessonDate: dates[1],
    content: "검증 제안",
  });
  expect(proposal.status).toBe("ACTIVE");
  expect(await lessons()).toEqual(baseline);
  expect(
    (await change("PATCH", path + "/proposals/" + proposal.id + "/accept", owner.token)).status,
  ).toBe("ACCEPTED");
  const detail = await apiRequest("GET", path, undefined, owner.token);
  expect(detail.data).toMatchObject({ status: "COMPLETED" });
  const swapped = await lessons();
  expect(swapped.slice(0, 2)).toMatchObject([
    { teacherName: other.name, isExchanged: true, exchangedLessonDate: dates[1] },
    { teacherName: owner.name, isExchanged: true, exchangedLessonDate: dates[0] },
  ]);
  const approved = await absence(4);
  expect((await change("PATCH", absences + "/" + approved.id + "/approve", admin)).status).toBe(
    "APPROVED",
  );
  const final = await lessons();
  expect(final.slice(0, 4)).toEqual(swapped.slice(0, 4));
  expect(final[4]).toMatchObject({ isAbsent: true });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.routeWebSocket("**/*", (ws) => ws.close());
  await page.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token: owner.token },
  );
  for (const route of ["/staff/class-management/weekly-schedule", "/schedule"]) {
    await page.setViewportSize(
      route === "/schedule" ? { width: 390, height: 844 } : { width: 1440, height: 960 },
    );
    for (const [i, label] of [
      [0, "교환"],
      [4, "결강"],
    ] as const) {
      await page.clock.setFixedTime(new Date(dates[i] + "T12:00:00+09:00"));
      await page.goto(site + route);
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  }
  const staff = "/staff/class-management/";
  const exchangePage = staff + "exchange-request";
  const absencePage = staff + "absence-request";
  const mobile = "/requests/class";
  const verifyPage = async (route: string, ...labels: string[]) => {
    await page.goto(site + route);
    for (const label of labels) {
      await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
    }
  };

  await page.setViewportSize({ width: 1440, height: 960 });
  await verifyPage(exchangePage, "완료", "거절됨");
  await verifyPage(exchangePage + "/new", "교환 신청서 작성하기");
  await verifyPage(exchangePage + "/" + request.id, "검증 신청", "검증 제안");
  await verifyPage(
    exchangePage + "/" + request.id + "/accepted?proposalId=" + proposal.id,
    "검증 제안",
  );
  await verifyPage(exchangePage + "/bad", "대기 중", "00.00.00");
  await verifyPage(absencePage, "승인", "거절됨");
  await verifyPage(absencePage + "/new", "결강 신청서 작성하기");
  await verifyPage(absencePage + "/" + approved.id, "검증 사유", "승인");

  await page.setViewportSize({ width: 390, height: 844 });
  await verifyPage(mobile, "완료", "거절됨");
  await verifyPage(mobile + "/" + request.id + "/proposals", "검증 제안", "검증 신청");
  await verifyPage(mobile + "/bad/proposals", "404");
});
