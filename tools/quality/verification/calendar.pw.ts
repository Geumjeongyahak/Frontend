import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page, type Response } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const date = "2097-05-13";
const calendar = site + "/staff/calendar?date=" + date;

async function session(browser: Browser, token: string) {
  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  const page = await context.newPage();
  await page.routeWebSocket("**/*", (ws) => ws.close());
  await page.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token },
  );
  return { context, page };
}

async function mutation(page: Page, method: string, path: string, action: () => Promise<void>) {
  const pending = page.waitForResponse(
    (response: Response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname === "/api/v1/" + path,
  );
  await action();
  const response = await pending;
  expect(response.ok(), method + " " + path + " returned " + response.status()).toBeTruthy();
  return response;
}

async function events() {
  const result = await apiRequest(
    "GET",
    "events?startDate=" + date + "&endDate=" + date + "&page=0&size=100",
  );
  expect(result.status).toBe(200);
  return (result.data as { content: { id: number; title: string; eventDate: string }[] }).content;
}

test("calendar shows monthly events and restricts administration", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const suffix = randomUUID().slice(0, 8);
  const email = "calendar-" + suffix + "@example.test";
  const title = "학사검증-" + suffix;
  const contexts: Awaited<ReturnType<typeof session>>[] = [];
  let userId: number | undefined;
  let eventId: number | undefined;
  let failed = false;
  try {
    const user = await apiRequest(
      "POST",
      "users",
      {
        email,
        password: "BrowserOnly1!",
        name: "학사검증교원-" + suffix,
        birthDate: "1990-01-01",
        role: "VOLUNTEER",
      },
      admin,
    );
    expect(user.status).toBe(201);
    userId = (user.data as { id: number }).id;
    requireIsolation(Number.isSafeInteger(userId) && userId > 0);
    const teacher = await login(email);
    const administrator = await session(browser, admin);
    contexts.push(administrator);
    const staff = await session(browser, teacher);
    contexts.push(staff);
    const page = administrator.page;
    await page.goto(calendar);
    let detail = page.getByRole("dialog", { name: /5월 13일/ });
    await expect(detail).toBeVisible();
    await detail.getByRole("button", { name: "상세 일정 닫기" }).click();
    await page.getByRole("button", { name: "다음 달 보기" }).click();
    await expect(page.getByLabel("2097년 6월 학사 일정")).toBeVisible();
    await page.getByRole("button", { name: "이전 달 보기" }).click();
    await expect(page.getByLabel("2097년 5월 학사 일정")).toBeVisible();
    await page.getByRole("button", { name: "새 일정 추가" }).click();
    const create = page.getByRole("dialog", { name: "새 일정 추가" });
    await create.locator('input[type="date"]').nth(0).fill(date);
    await create.locator('input[type="date"]').nth(1).fill(date);
    await create.getByPlaceholder("일정 제목을 입력하세요.").fill(title);
    await create.getByPlaceholder("일정 내용을 입력하세요.").fill("합성 학사 일정");
    const created = await mutation(page, "POST", "admin/events", () =>
      create.getByRole("button", { name: "추가하기" }).click(),
    );
    eventId = ((await created.json()) as { id: number }).id;
    requireIsolation(Number.isSafeInteger(eventId) && eventId > 0);
    await expect
      .poll(async () => (await events()).find((item) => item.id === eventId))
      .toMatchObject({
        title: "📌 " + title,
        eventDate: date,
      });
    detail = page.getByRole("dialog", { name: /5월 13일/ });
    await expect(detail.getByText(title, { exact: true })).toBeVisible();

    await staff.page.goto(calendar);
    const staffDetail = staff.page.getByRole("dialog", { name: /5월 13일/ });
    await expect(staffDetail.getByText(title, { exact: true })).toBeVisible();
    await expect(staff.page.getByRole("button", { name: "새 일정 추가" })).toHaveCount(0);
    await expect(staffDetail.getByRole("button", { name: "편집" })).toHaveCount(0);
    const denied = await apiRequest(
      "PATCH",
      "admin/events/" + eventId,
      { title: "권한 검증" },
      teacher,
    );
    expect(denied.status).toBe(403);
    expect((await events()).find((item) => item.id === eventId)?.title).toBe("📌 " + title);

    await detail.getByRole("button", { name: "편집" }).click();
    await detail.getByRole("button", { name: "수정", exact: true }).click();
    await detail.getByPlaceholder("일정 제목을 입력하세요.").fill(title + "-수정");
    await mutation(page, "PATCH", "admin/events/" + eventId, () =>
      detail.getByRole("button", { name: "수정 완료" }).click(),
    );
    await expect(detail.getByText(title + "-수정", { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await events()).find((item) => item.id === eventId)?.title)
      .toBe("📌 " + title + "-수정");
    await staff.page.reload();
    await expect(staffDetail.getByText(title + "-수정", { exact: true })).toBeVisible();
    await mutation(page, "DELETE", "admin/events/" + eventId, () =>
      detail.getByRole("button", { name: "삭제", exact: true }).click(),
    );
    await expect.poll(async () => (await events()).some((item) => item.id === eventId)).toBe(false);
    eventId = undefined;
    await page.reload();
    await expect(page.getByText(title + "-수정", { exact: true })).toHaveCount(0);

    // The full calendar grid includes adjacent-month days.
    const emptyMonth = await apiRequest(
      "GET",
      "events?startDate=2097-05-25&endDate=2097-07-07&page=0&size=100",
    );
    expect(emptyMonth.status).toBe(200);
    expect((emptyMonth.data as { content: unknown[] }).content).toEqual([]);
    await staff.page.goto(site + "/staff/calendar?date=2097-06-13");
    const month = staff.page.getByLabel("2097년 6월 학사 일정");
    await expect(month).toBeVisible();
    await expect(
      staff.page
        .getByRole("dialog", { name: /6월 13일/ })
        .getByText("등록된 상세 일정이 없습니다."),
    ).toBeVisible();
    await staff.page.getByRole("button", { name: "상세 일정 닫기" }).click();
    await expect(month.getByRole("button", { name: /2097년 6월 \d+일 0개 일정/ })).toHaveCount(30);
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    const cleanup: string[] = [];
    for (const item of contexts) {
      try {
        await item.context.close();
      } catch {
        cleanup.push("context close");
      }
    }
    for (const path of [
      ...(eventId ? ["admin/events/" + eventId] : []),
      ...(userId ? ["users/" + userId] : []),
    ]) {
      try {
        const result = await apiRequest("DELETE", path, undefined, admin);
        if (result.status < 200 || result.status >= 300) cleanup.push(path + ": " + result.status);
      } catch {
        cleanup.push(path + ": request failed");
      }
    }
    if (failed && cleanup.length)
      test.info().annotations.push({ type: "cleanup", description: cleanup.join(", ") });
    else if (!failed) expect(cleanup, "synthetic cleanup").toEqual([]);
  }
});
