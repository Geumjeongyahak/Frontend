import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const list = "/staff/finance-management";

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

test("teacher creates an actual payment and navigates filtered finance results safely", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "finance-" + randomUUID() + "@example.test";
  const user = await apiRequest(
    "POST",
    "users",
    {
      email,
      password: "BrowserOnly1!",
      name: "재무검증교원",
      birthDate: "1990-01-01",
      role: "VOLUNTEER",
    },
    admin,
  );
  expect([200, 201]).toContain(user.status);
  const teacher = await login(email);
  const students = await read<{ name: string; classrooms: { id: number; name: string }[] }[]>(
    "students",
    admin,
  );
  const classroomId = students
    .find((s) => s.name === "테스트학생")
    ?.classrooms.find((c) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const keyword = "재무검증-" + randomUUID();
  const title = keyword + " 신청";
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
  await context.addInitScript(
    ({ site, token }) => {
      if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
    },
    { site, token: teacher },
  );
  try {
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(site + list + "/new", { waitUntil: "networkidle" });
    const submit = page.getByRole("button", { name: "결제 신청서 제출하기" });
    await expect(submit).toBeDisabled();
    await page.getByPlaceholder("제목").fill(title);
    await page.getByLabel(/분반/).selectOption("classroom:" + classroomId);
    await expect(submit).toBeDisabled();
    await page.getByPlaceholder("품목").fill("검증 노트");
    await page.getByPlaceholder("1").fill("0");
    await expect(submit).toBeDisabled();
    await page.getByPlaceholder("1").fill("2");
    await page.getByPlaceholder("결제 사유").fill("수업 검증");
    await expect(submit).toBeEnabled();
    const submitted = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" && new URL(r.url()).pathname.endsWith("/purchase-requests"),
    );
    await submit.click();
    const response = await submitted;
    expect(response.ok()).toBe(true);
    const created = (await response.json()) as { id: number };
    requireIsolation(Number.isSafeInteger(created.id) && created.id > 0);
    await expect(page).toHaveURL(new RegExp(list + "(?:\\?|$)"));
    const saved = await read<{
      title: string;
      paymentType: string;
      classroomId: number;
      items: { name: string; quantity: number; reason: string }[];
    }>("purchase-requests/" + created.id, teacher);
    expect(saved).toMatchObject({
      title,
      paymentType: "ACTUAL",
      classroomId,
      items: [{ name: "검증 노트", quantity: 2, reason: "수업 검증" }],
    });

    const mobile = await context.newPage();
    await mobile.routeWebSocket("**/*", (ws) => ws.close());
    await mobile.setViewportSize({ width: 390, height: 844 });
    await mobile.goto(site + "/requests/payment", { waitUntil: "networkidle" });
    await expect(mobile.getByRole("heading", { name: title, exact: true })).toBeVisible();
    await mobile.close();

    for (let i = 0; i < 9; i++) {
      const seed = await apiRequest(
        "POST",
        "purchase-requests",
        {
          title: keyword + " 추가 " + i,
          content: "검증 신청",
          classroomId,
          paymentType: "ACTUAL",
          items: [{ name: "검증 노트", quantity: 1, reason: "수업 검증" }],
        },
        teacher,
      );
      expect([200, 201]).toContain(seed.status);
    }
    await page.getByRole("textbox", { name: "결제 신청 검색" }).fill(keyword);
    await page.getByRole("button", { name: "검색" }).click();
    await page.getByRole("button", { name: "전체", exact: true }).click();
    await page.getByRole("option", { name: "실 결제" }).click();
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get("keyword") === keyword &&
        url.searchParams.get("paymentType") === "ACTUAL",
    );
    const next = page.getByRole("link", { name: "다음 페이지" });
    await expect(next).toHaveAttribute("href", new RegExp("page=2"));
    const nextList = page.waitForResponse((r) => {
      const url = new URL(r.url());
      return (
        r.request().method() === "GET" &&
        url.pathname.endsWith("/purchase-requests") &&
        url.searchParams.get("page") === "1" &&
        url.searchParams.get("keyword") === keyword &&
        url.searchParams.get("paymentType") === "ACTUAL"
      );
    });
    await next.click();
    expect((await nextList).ok()).toBe(true);
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get("page") === "2" &&
        url.searchParams.get("keyword") === keyword &&
        url.searchParams.get("paymentType") === "ACTUAL",
    );
    await expect(page.getByText(keyword, { exact: false }).first()).toBeVisible();

    const writes: string[] = [];
    const invalidReads: string[] = [];
    page.on("request", (request) => {
      if (["POST", "PATCH", "PUT", "DELETE"].includes(request.method())) writes.push(request.url());
      if (/\/purchase-requests\/(?:abc|0)(?:\?|$)/.test(request.url()))
        invalidReads.push(request.url());
    });
    for (const id of ["abc", "0"]) {
      await page.goto(site + list + "/" + id, { waitUntil: "networkidle" });
      await expect(page.getByText(title, { exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: /결제.*(확인|수정|신청)/ })).toHaveCount(0);
    }
    expect(writes).toEqual([]);
    expect(invalidReads).toEqual([]);
  } finally {
    await context.close();
  }
});
