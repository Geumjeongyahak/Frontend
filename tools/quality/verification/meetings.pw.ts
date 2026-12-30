import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const routePath = "/staff/archive/meeting-records";
const endpoint = "/api/v1/meeting-records";

type Meeting = {
  id: number;
  title: string;
  agenda: string;
  discussion?: string;
  suggestion?: string;
  status: string;
  authorId: number;
  absenceReports?: { id: number; authorId: number; reason: string; opinion: string }[];
};

async function write<T>(method: string, path: string, token: string, body: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201], method + " " + path).toContain(result.status);
  return result.data as T;
}

async function readMeeting(id: number, token: string) {
  const result = await apiRequest("GET", "meeting-records/" + id, undefined, token);
  expect(result.status).toBe(200);
  return result.data as Meeting;
}

async function createTeacher() {
  const admin = await login("admin@example.test");
  const email = "meeting-" + randomUUID() + "@example.test";
  const user = await write<{ id: number }>("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "회의검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  return { token: await login(email), id: user.id };
}

test("R39–41 D01 D02 teacher meeting and absence lifecycle", async ({ browser }) => {
  verifyStack();
  const teacher = await createTeacher();
  const other = await createTeacher();
  const prefix = "교학 검증 " + randomUUID();
  const otherTitle = prefix + " 다른 교원";
  const otherRecord = await write<Meeting>("POST", "meeting-records", other.token, {
    title: otherTitle,
    agenda: "<p>다른 교원 안건</p>",
  });
  requireIsolation(Number.isSafeInteger(otherRecord.id));
  const title = prefix + " 본인";
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  try {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (ws) => ws.close());
    await page.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token: teacher.token },
    );
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(site + routePath + "/new", { waitUntil: "networkidle" });
    await expect(page.getByRole("tab", { name: "회의 전" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.getByLabel("제목", { exact: true }).fill(title);
    await page.locator('#meeting-agenda [contenteditable="true"]:visible').fill("검증 안건");
    const created = page.waitForResponse(
      (response) => response.url() === api + endpoint && response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "작성 완료", exact: true }).click();
    const createdResponse = await created;
    expect(createdResponse.ok()).toBe(true);
    const record = (await createdResponse.json()) as Meeting;
    requireIsolation(Number.isSafeInteger(record.id));
    await expect(page).toHaveURL(site + routePath + "/" + record.id);
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    const saved = await readMeeting(record.id, teacher.token);
    expect(saved).toMatchObject({ title, status: "BEFORE_MEETING", authorId: teacher.id });
    expect(saved.agenda).toContain("검증 안건");

    const reason = page.getByPlaceholder("불참사유");
    const opinion = page.getByPlaceholder("의견");
    await reason.fill("최초 불참 사유");
    await opinion.fill("최초 의견");
    const reportCreated = page.waitForResponse(
      (response) =>
        response.url() === api + endpoint + "/" + record.id + "/absence-reports" &&
        response.request().method() === "POST",
    );
    await page.getByRole("button", { name: "작성 완료", exact: true }).click();
    expect((await reportCreated).ok()).toBe(true);
    await expect(page.getByText("최초 불참 사유", { exact: true })).toBeVisible();
    const report = (await readMeeting(record.id, teacher.token)).absenceReports?.find(
      (item) => item.authorId === teacher.id,
    );
    requireIsolation(report && Number.isSafeInteger(report.id));

    let failUpdate = true;
    const reportUrl = api + endpoint + "/" + record.id + "/absence-reports/" + report.id;
    await page.route(reportUrl, async (route) => {
      if (failUpdate && route.request().method() === "PATCH") {
        await route.fulfill({
          status: 503,
          headers: { "access-control-allow-origin": site },
          json: { message: "합성 수정 실패" },
        });
      } else {
        await route.fallback();
      }
    });
    await page.getByRole("button", { name: "수정", exact: true }).last().click();
    const edit = page.locator("#absence-report-edit-form-" + report.id);
    const editReason = edit.getByPlaceholder("불참사유");
    const editOpinion = edit.getByPlaceholder("의견");
    await editReason.fill("수정 불참 사유");
    await editOpinion.fill("수정 의견");
    const failed = page.waitForResponse(
      (response) => response.url() === reportUrl && response.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "수정 완료", exact: true }).click();
    expect((await failed).status()).toBe(503);
    await expect(page.getByRole("alert").filter({ hasText: "실패했습니다" })).toHaveText(
      "불참 사유서 수정에 실패했습니다.",
    );
    await expect(editReason).toHaveValue("수정 불참 사유");
    await expect(editOpinion).toHaveValue("수정 의견");
    expect((await readMeeting(record.id, teacher.token)).absenceReports).toContainEqual(
      expect.objectContaining({ id: report.id, reason: "최초 불참 사유", opinion: "최초 의견" }),
    );

    failUpdate = false;
    const updated = page.waitForResponse(
      (response) => response.url() === reportUrl && response.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "수정 완료", exact: true }).click();
    expect((await updated).ok()).toBe(true);
    await expect(page.getByText("수정 불참 사유", { exact: true })).toBeVisible();
    expect((await readMeeting(record.id, teacher.token)).absenceReports).toContainEqual(
      expect.objectContaining({ id: report.id, reason: "수정 불참 사유", opinion: "수정 의견" }),
    );

    await page.getByRole("button", { name: "수정", exact: true }).first().click();
    await page.getByRole("tab", { name: "회의 후" }).click();
    await page
      .locator('#meeting-discussion [contenteditable="true"]:visible')
      .fill("검증 논의 사항");
    await page
      .locator('#meeting-suggestion [contenteditable="true"]:visible')
      .fill("검증 결정 사항");
    const after = page.waitForResponse(
      (response) =>
        response.url() === api + endpoint + "/" + record.id &&
        response.request().method() === "PATCH",
    );
    await page.getByRole("button", { name: "수정 완료", exact: true }).click();
    expect((await after).ok()).toBe(true);
    await expect
      .poll(async () => (await readMeeting(record.id, teacher.token)).status)
      .toBe("AFTER_MEETING");
    const completed = await readMeeting(record.id, teacher.token);
    expect(completed.discussion).toContain("검증 논의 사항");
    expect(completed.suggestion).toContain("검증 결정 사항");
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText("검증 논의 사항", { exact: true })).toBeVisible();
    await expect(page.getByText("검증 결정 사항", { exact: true })).toBeVisible();
    await expect(page.getByPlaceholder("불참사유")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "수정", exact: true })).toHaveCount(1);
    await page.getByRole("button", { name: "수정", exact: true }).click();
    await expect(page.getByRole("tab", { name: "회의 전" })).toBeDisabled();
    await page.getByRole("button", { name: "취소", exact: true }).click();

    await page.goto(site + routePath, { waitUntil: "networkidle" });
    await page.getByLabel("교학 회의록 검색").fill(prefix);
    await page.getByRole("button", { name: "검색", exact: true }).click();
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByText(otherTitle, { exact: true })).toBeVisible();
    const filtered = page.waitForResponse(
      (response) =>
        new URL(response.url()).origin === api &&
        new URL(response.url()).pathname === endpoint &&
        new URL(response.url()).searchParams.get("mineOnly") === "true",
    );
    await page.getByRole("button", { name: "내가 작성한 글만 보기" }).click();
    expect((await filtered).ok()).toBe(true);
    await expect(page.getByRole("button", { name: "내가 작성한 글만 보기" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByText(title, { exact: true })).toBeVisible();
    await expect(page.getByText(otherTitle, { exact: true })).toHaveCount(0);

    for (let i = 1; i <= 10; i++) {
      await write("POST", "meeting-records", teacher.token, {
        title: prefix + " 추가 " + i,
        agenda: "<p>목록 확인</p>",
      });
    }
    const secondPage = page.waitForResponse((r) => {
      const url = new URL(r.url());
      return (
        r.request().method() === "GET" &&
        url.origin === api &&
        url.pathname === endpoint &&
        url.searchParams.get("page") === "1" &&
        url.searchParams.get("size") === "10" &&
        url.searchParams.get("mineOnly") === "true"
      );
    });
    await page.goto(site + routePath + "?mineOnly=1&page=2", { waitUntil: "networkidle" });
    const secondResponse = await secondPage;
    expect(secondResponse.ok()).toBe(true);
    const second = (await secondResponse.json()) as { content: Meeting[]; totalPages: number };
    expect(second.totalPages).toBe(2);
    expect(second.content).toHaveLength(1);
    expect(second.content[0].authorId).toBe(teacher.id);
    await expect(page.getByText(second.content[0].title, { exact: true })).toBeVisible();
    await expect(page.getByText(otherTitle, { exact: true })).toHaveCount(0);
    const invalidWrites: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (
        url.origin === api &&
        url.pathname.startsWith(endpoint) &&
        !["GET", "OPTIONS", "HEAD"].includes(request.method())
      ) {
        invalidWrites.push(request.method());
      }
    });
    const invalid = page.waitForResponse(
      (response) =>
        response.url() === api + endpoint + "/NaN" && response.request().method() === "GET",
    );
    await page.goto(site + routePath + "/invalid-id", { waitUntil: "networkidle" });
    expect((await invalid).status()).toBe(400);
    await expect(
      page.getByRole("alert").filter({ hasText: "교학 회의록을 불러오지 못했습니다." }),
    ).toHaveText("교학 회의록을 불러오지 못했습니다.");
    expect(invalidWrites).toEqual([]);
  } finally {
    await context.close();
  }
});
