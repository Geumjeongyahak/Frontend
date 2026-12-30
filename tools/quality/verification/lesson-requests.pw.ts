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
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.routeWebSocket("**/*", (ws) => ws.close());
  await page.addInitScript(
    ({ site, token, admin }) => {
      if (location.origin === site)
        localStorage.setItem(
          "geumjeongyahak.accessToken",
          location.pathname === "/admin" ? admin : token,
        );
    },
    { site, token: owner.token, admin },
  );

  const prefix = "/staff/class-management/";
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.clock.setFixedTime(new Date("2099-05-27T12:00:00+09:00"));
  async function submit(
    kind: "exchange" | "absence",
    date: string,
    endpoint: string,
    label: string,
  ) {
    const url = site + prefix + kind + "-request";
    await page.goto(url + "/new", { waitUntil: "networkidle" });
    await page.getByPlaceholder("제목", { exact: true }).fill(label + " 작성 검사");
    await page.locator('input[type="date"]').first().fill(date, { force: true });
    if (kind === "absence") {
      const writes: string[] = [];
      const record = (req: import("@playwright/test").Request) => {
        if (req.method() === "POST" && req.url().endsWith("/" + endpoint))
          writes.push(req.method());
      };
      page.on("request", record);
      const dialog = page.waitForEvent("dialog", { timeout: 5000 }).then(async (dialog) => {
        const msg = dialog.message();
        await dialog.accept();
        return msg;
      });
      await page.getByRole("button", { name: "작성 완료" }).click();
      expect(await dialog).toBe("필수 입력값을 확인해주세요.");
      await page.waitForLoadState("networkidle");
      page.off("request", record);
      expect(writes).toEqual([]);
    }
    await page.getByPlaceholder(label + " 신청 사유").fill("검증 본문");
    const response = page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().endsWith("/" + endpoint),
      { timeout: 10000 },
    );
    await page.getByRole("button", { name: "작성 완료" }).click();
    const result = await response;
    expect(result.ok()).toBe(true);
    const created = (await result.json()) as { id: number; status: string };
    expect(created.status).toBe("PENDING");
    await page.waitForURL(url);
    await page
      .getByText(label + " 작성 검사", { exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(url + "/" + created.id);
    await expect(page.getByText("검증 본문", { exact: true }).first()).toBeVisible();
    return created;
  }
  const rejected = await submit("exchange", dates[2], exchanges, "교환");

  expect(
    (await change("PATCH", exchanges + "/" + rejected.id + "/reject", admin, { note: "교환 반려" }))
      .status,
  ).toBe("REJECTED");
  const denied = await submit("absence", dates[3], absences, "결강");

  for (const name of ["수정", "삭제"])
    await expect(page.getByRole("button", { name, exact: true })).toBeEnabled();
  const viewer = await context.newPage();
  await viewer.routeWebSocket("**/*", (ws) => ws.close());
  await viewer.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token: other.token },
  );
  await viewer.goto(site + prefix + "absence-request/" + denied.id, { waitUntil: "networkidle" });
  await expect(viewer.getByText("검증 본문", { exact: true })).toBeVisible();
  for (const name of ["수정", "삭제"])
    await expect(viewer.getByRole("button", { name, exact: true })).toHaveCount(0);
  await viewer.close();

  expect(
    (await change("PATCH", absences + "/" + denied.id + "/reject", admin, { note: "결강 반려" }))
      .status,
  ).toBe("REJECTED");
  expect(await lessons()).toEqual(baseline);
  const request = await exchange(0);
  expect(request.status).toBe("PENDING");
  const path = exchanges + "/" + request.id;
  expect((await change("PATCH", path + "/approve", admin)).status).toBe("APPROVED");
  const substitute = await teacher("대체교원", admin);
  const alternate = await change("POST", path + "/proposals", substitute.token, {
    content: "대체 제안 검사",
  });
  expect(alternate.status).toBe("ACTIVE");
  const proposal = await change("POST", path + "/proposals", other.token, {
    lessonDate: dates[1],
    content: "검증 제안",
  });
  expect(proposal.status).toBe("ACTIVE");
  const selection = site + prefix + "exchange-request/" + request.id + "/accepted?proposalId=";
  for (const [selected, shown, hidden] of [
    [alternate.id, "대체 제안 검사", "검증 제안"],
    [proposal.id, "검증 제안", "대체 제안 검사"],
  ] as const) {
    await page.goto(selection + selected, { waitUntil: "networkidle" });
    await expect(page.getByText(shown, { exact: true })).toBeVisible();
    await expect(page.getByText(hidden, { exact: true })).toHaveCount(0);
  }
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

  const acceptedPath = exchangePage + "/" + request.id + "/accepted?proposalId=";
  await expect(page.getByText("대체 제안 검사", { exact: true })).toHaveCount(0);
  for (const id of [String(alternate.id), "0", "bad", "-1", "1.5", "999999"]) {
    await page.goto(site + acceptedPath + id, { waitUntil: "networkidle" });
    await expect(page.getByText("등록된 교환 제안이 없습니다.", { exact: true })).toBeVisible();
    for (const label of ["검증 제안", "대체 제안 검사"])
      await expect(page.getByText(label, { exact: true })).toHaveCount(0);
  }

  await verifyPage(exchangePage + "/bad", "대기 중", "00.00.00");
  await verifyPage(absencePage, "승인", "거절됨");
  await verifyPage(absencePage + "/new", "결강 신청서 작성하기");
  await verifyPage(absencePage + "/" + approved.id, "검증 사유", "승인");

  await page.setViewportSize({ width: 390, height: 844 });
  await verifyPage(mobile, "완료", "거절됨");
  await verifyPage(mobile + "/" + request.id + "/proposals", "검증 제안", "검증 신청");
  await verifyPage(mobile + "/bad/proposals", "404");

  await page.goto(site + mobile, { waitUntil: "networkidle" });
  await page.getByText("결강 신청", { exact: true }).first().click();
  await expect(page.getByText("승인", { exact: true }).first()).toBeVisible();

  const writes: string[] = [];
  page.on("request", (r) => {
    if (
      !["GET", "OPTIONS", "HEAD"].includes(r.method()) &&
      /\/(lesson-exchange-requests|absence-requests)/.test(r.url())
    )
      writes.push(r.method());
  });
  for (const [url, body] of [
    [exchangePage, "검증 신청"],
    [absencePage, "검증 사유"],
  ]) {
    for (const id of ["bad", "0"]) {
      await page.goto(site + url + "/" + id, { waitUntil: "networkidle" });
      await expect(page.getByText(body, { exact: true })).toHaveCount(0);
      await expect(page.getByText("00.00.00", { exact: true }).first()).toBeVisible();
    }
  }
  expect(writes).toEqual([]);

  await page.setViewportSize({ width: 1440, height: 960 });
  for (const [label, title, status, detail] of [
    ["수업 교환 요청 관리", "교환 신청", "완료", "검증 신청"],
    ["수업 결강 요청 관리", "결강 신청", "승인", "검증 사유"],
  ] as const) {
    await page.goto(site + "/admin");
    await page
      .getByRole("navigation", { name: "관리자 메뉴" })
      .getByRole("button", { name: label, exact: true })
      .click();
    const row = page.getByRole("row").filter({ hasText: title }).first();
    await expect(row).toContainText(status);
    await row.click();
    await expect(page.getByText(detail, { exact: true }).first()).toBeVisible();
  }
});
