import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
const requests = "purchase-requests";
const adminRequests = "admin/" + requests;

async function write(method: string, path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201], method + " " + path + " returned " + result.status).toContain(result.status);
  return result.data as { id: number; status: string; balance: number };
}

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

test("purchase review and confirmation persist vendor balance and history", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "purchase-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "구매검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  const teacher = await login(email);
  const guest = await login("guest@example.test");
  const students = await read<{ name: string; classrooms: { id: number; name: string }[] }[]>(
    "students",
    admin,
  );
  const classroomId = students
    .find((s) => s.name === "테스트학생")
    ?.classrooms.find((c) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const vendor = await write("POST", "admin/vendors", admin, {
    name: "검증거래처-" + randomUUID(),
  });
  await write("POST", "admin/vendors/" + vendor.id + "/charges", admin, {
    amount: 100,
    memo: "검증 초기 잔액",
  });
  const body = {
    title: "구매 검증 " + randomUUID(),
    content: "검증 신청",
    classroomId,
    paymentType: "ACTUAL",
    items: [{ name: "검증 노트", quantity: 1, reason: "수업 검증" }],
  };
  const rejected = await write("POST", requests, teacher, { ...body, title: body.title + " 반려" });
  expect(rejected.status).toBe("PENDING");
  expect(
    (
      await write("PATCH", adminRequests + "/" + rejected.id + "/reject", admin, {
        note: "검증 반려",
      })
    ).status,
  ).toBe("REJECTED");
  expect(
    await read<{ status: string; note: string }>(requests + "/" + rejected.id, teacher),
  ).toMatchObject({ status: "REJECTED", note: "검증 반려" });

  const purchase = await write("POST", requests, teacher, body);
  expect(purchase.status).toBe("PENDING");
  const path = adminRequests + "/" + purchase.id;
  expect(
    (await apiRequest("PATCH", path + "/approve", { note: "권한 검사" }, teacher)).status,
  ).toBe(403);
  expect((await write("PATCH", path + "/approve", admin, { note: "검증 승인" })).status).toBe(
    "APPROVED",
  );
  expect(
    (
      await write("POST", requests + "/" + purchase.id + "/report", teacher, {
        transactions: [
          { vendorId: vendor.id, itemNames: ["검증 노트"], amount: 30, paymentMethod: "CARD" },
        ],
      })
    ).status,
  ).toBe("PURCHASED");

  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  const session = async (token: string) => {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (ws) => ws.close());
    await page.addInitScript(
      ({ site, token }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", token);
      },
      { site, token },
    );
    return page;
  };
  try {
    const staffPage = await session(teacher);
    await staffPage.goto(site + "/staff/finance-management/" + purchase.id, {
      waitUntil: "networkidle",
    });
    await expect(staffPage.getByText(body.title, { exact: true }).first()).toBeVisible();
    await expect(staffPage.getByRole("button", { name: "결제 확인", exact: true })).toHaveCount(0);
    await staffPage.close();
    expect((await apiRequest("GET", "admin/vendors/" + vendor.id, undefined, guest)).status).toBe(
      403,
    );

    const page = await session(admin);
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(site + "/admin", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "결제 요청 관리", exact: true }).click();
    await page.getByRole("cell", { name: body.title, exact: true }).click();
    await page.getByRole("button", { name: "결제 확인", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "결제 요청 처리" });
    await expect(dialog).toBeVisible();
    const confirmed = page.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url().endsWith("/" + purchase.id + "/confirm"),
    );
    await dialog.getByRole("button", { name: "확인", exact: true }).click();
    expect((await confirmed).ok()).toBe(true);
    await expect
      .poll(async () => (await read<{ status: string }>(path, admin)).status)
      .toBe("CONFIRMED");

    const detail = await read<{
      transactions: { vendorId: number; amount: number; itemNames: string[] }[];
    }>(path, admin);
    expect(detail.transactions).toMatchObject([
      { vendorId: vendor.id, amount: 30, itemNames: ["검증 노트"] },
    ]);
    const balance = await read<{ balance: number; name: string }>(
      "admin/vendors/" + vendor.id,
      admin,
    );
    expect(balance.balance).toBe(70);
    const histories = await read<
      { type: string; amount: number; balanceAfter: number; purchaseRequestId: number | null }[]
    >("admin/vendors/" + vendor.id + "/histories", admin);
    const deductions = histories.filter((h) => h.purchaseRequestId === purchase.id);
    expect(deductions).toMatchObject([{ type: "DEDUCT", amount: 30, balanceAfter: 70 }]);
    const retry = await apiRequest("PATCH", path + "/confirm", undefined, admin);
    expect(retry.status).toBe(409);
    expect((await read<{ balance: number }>("admin/vendors/" + vendor.id, admin)).balance).toBe(70);
    const after = await read<{ purchaseRequestId: number | null }[]>(
      "admin/vendors/" + vendor.id + "/histories",
      admin,
    );
    expect(after.filter((h) => h.purchaseRequestId === purchase.id)).toHaveLength(1);
  } finally {
    await context.close();
  }
});
