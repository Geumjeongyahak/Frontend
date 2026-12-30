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
  const otherVendor = await write("POST", "admin/vendors", admin, {
    name: "검증다른거래처-" + randomUUID(),
  });
  await write("POST", "admin/vendors/" + otherVendor.id + "/charges", admin, {
    amount: 50,
    memo: "다른 거래처 잔액",
  });
  const vendorBalance = async (id: number) =>
    (await read<{ balance: number }>("admin/vendors/" + id, admin)).balance;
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
    const purchaseRow = page
      .getByRole("row")
      .filter({ has: page.getByRole("cell", { name: body.title, exact: true }) });
    const rejectedRow = page
      .getByRole("row")
      .filter({ has: page.getByRole("cell", { name: body.title + " 반려", exact: true }) });
    await expect(rejectedRow.getByRole("cell", { name: "반려", exact: true })).toBeVisible();
    await expect(purchaseRow.getByRole("cell", { name: "승인", exact: true })).toBeVisible();
    expect(
      (
        await write("POST", requests + "/" + purchase.id + "/report", teacher, {
          transactions: [
            { vendorId: vendor.id, itemNames: ["검증 노트"], amount: 30, paymentMethod: "CARD" },
          ],
        })
      ).status,
    ).toBe("PURCHASED");

    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "결제 요청 관리", exact: true }).click();
    await expect(purchaseRow.getByRole("cell", { name: "구매 완료", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "거래처별 잔액 확인", exact: true }).click();
    const balances = page.getByRole("dialog", { name: "현재 거래처별 잔액" });
    const vendorName = (await read<{ name: string }>("admin/vendors/" + vendor.id, admin)).name;
    const otherName = (await read<{ name: string }>("admin/vendors/" + otherVendor.id, admin)).name;
    const balanceRow = (name: string) =>
      balances.getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) });
    await expect(
      balanceRow(vendorName).getByRole("cell", { name: "0원", exact: true }),
    ).toBeVisible();
    await expect(
      balanceRow(otherName).getByRole("cell", { name: "50원", exact: true }),
    ).toBeVisible();
    await balances.getByRole("button", { name: "닫기", exact: true }).click();
    await page.getByRole("cell", { name: body.title, exact: true }).click();
    await page.getByRole("button", { name: "결제 확인", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "결제 요청 처리" });
    await expect(dialog).toBeVisible();
    const insufficient = page.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url().endsWith("/" + purchase.id + "/confirm"),
    );
    await dialog.getByRole("button", { name: "확인", exact: true }).click();
    expect((await insufficient).status()).toBe(409);
    await expect
      .poll(async () => (await read<{ status: string }>(path, admin)).status)
      .toBe("PURCHASED");
    expect(await vendorBalance(vendor.id)).toBe(0);
    await expect(purchaseRow.getByRole("cell", { name: "구매 완료", exact: true })).toBeVisible();
    await expect(page.getByText("구매 요청을 결제 확인했습니다.", { exact: true })).toHaveCount(0);
    const failedCharge = await apiRequest(
      "POST",
      "admin/vendors/" + vendor.id + "/charges",
      {
        amount: 0,
        memo: "실패 충전 검증",
      },
      admin,
    );
    expect([400, 409, 422]).toContain(failedCharge.status);
    expect(await vendorBalance(vendor.id)).toBe(0);
    expect(await vendorBalance(otherVendor.id)).toBe(50);
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "결제 요청 관리", exact: true }).click();
    await page.getByRole("button", { name: "거래처별 잔액 확인", exact: true }).click();
    await expect(
      balanceRow(vendorName).getByRole("cell", { name: "0원", exact: true }),
    ).toBeVisible();
    await expect(
      balanceRow(otherName).getByRole("cell", { name: "50원", exact: true }),
    ).toBeVisible();
    await balances.getByRole("button", { name: "닫기", exact: true }).click();
    await write("POST", "admin/vendors/" + vendor.id + "/charges", admin, {
      amount: 100,
      memo: "검증 초기 잔액",
    });
    expect(await vendorBalance(vendor.id)).toBe(100);
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "결제 요청 관리", exact: true }).click();
    await purchaseRow.getByRole("cell", { name: body.title, exact: true }).click();
    await page.getByRole("button", { name: "결제 확인", exact: true }).click();
    await expect(dialog).toBeVisible();
    const confirmed = page.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url().endsWith("/" + purchase.id + "/confirm"),
    );
    await dialog.getByRole("button", { name: "확인", exact: true }).click();
    expect((await confirmed).ok()).toBe(true);
    await expect
      .poll(async () => (await read<{ status: string }>(path, admin)).status)
      .toBe("CONFIRMED");

    await expect(purchaseRow.getByRole("cell", { name: "결제 확인", exact: true })).toBeVisible();
    expect(await vendorBalance(otherVendor.id)).toBe(50);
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
test("teacher purchase receipt upload failure can be retried and persisted", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "purchase-receipt-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "증빙검증교원",
    birthDate: "1990-01-01",
    role: "VOLUNTEER",
  });
  const teacher = await login(email);
  const students = await read<{ name: string; classrooms: { id: number; name: string }[] }[]>(
    "students",
    admin,
  );
  const classroomId = students
    .find((s) => s.name === "테스트학생")
    ?.classrooms.find((c) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const vendor = await write("POST", "admin/vendors", admin, {
    name: "증빙검증거래처-" + randomUUID(),
  });
  const title = "증빙 재시도 검증 " + randomUUID();
  const names = ["검증 노트", "검증 펜"];
  const purchase = await write("POST", requests, teacher, {
    title,
    content: "합성 증빙 검증",
    classroomId,
    paymentType: "ACTUAL",
    items: names.map((name) => ({ name, quantity: 1, reason: "수업 검증" })),
  });
  const path = requests + "/" + purchase.id;
  expect(
    (await write("PATCH", "admin/" + path + "/approve", admin, { note: "검증 승인" })).status,
  ).toBe("APPROVED");
  type Detail = {
    status: string;
    items: { id: number; name: string }[];
    transactions: {
      vendorId: number;
      amount: number;
      itemNames: string[];
      receiptFileId?: string | null;
    }[];
    proposal?: { receipts: { fileId: string }[] } | null;
  };
  const initial = await read<Detail>(path, teacher);
  expect(initial.status).toBe("APPROVED");
  const itemIds = names.map((name) => initial.items.find((item) => item.name === name)?.id);
  expect(itemIds.every((id) => Number.isSafeInteger(id))).toBe(true);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
    "base64",
  );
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
      { site, token: teacher },
    );
    await page.setViewportSize({ width: 1440, height: 960 });
    let failUploads = true;
    let failedUploads = 0;
    let reportWrites = 0;
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (
        url.origin === api &&
        request.method() === "POST" &&
        url.pathname.endsWith("/" + path + "/report")
      ) {
        reportWrites += 1;
      }
    });
    await page.route(
      (url) => url.origin === api && url.pathname === "/api/v1/files/images/purchase-items",
      async (route) => {
        if (failUploads && route.request().method() === "POST") {
          failedUploads += 1;
          await route.fulfill({
            status: 503,
            headers: { "access-control-allow-origin": site },
            json: { message: "합성 증빙 업로드 실패" },
          });
        } else {
          await route.fallback();
        }
      },
    );
    await page.goto(site + "/staff/finance-management/" + purchase.id, {
      waitUntil: "networkidle",
    });
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
    for (const [index, id] of itemIds.entries()) {
      await page.locator("#vendor-" + id).selectOption(String(vendor.id));
      await page.locator("#price-" + id).fill(index === 0 ? "20" : "10");
      await page.locator("#receipt-" + id).setInputFiles({
        name: "synthetic-receipt-" + index + ".png",
        mimeType: "image/png",
        buffer: png,
      });
    }
    const submit = page.getByRole("button", { name: "구매 완료 보고하기", exact: true });
    await submit.click();
    await expect.poll(() => failedUploads).toBe(2);
    await expect(page.getByText("합성 증빙 업로드 실패", { exact: true }).first()).toBeVisible();
    await expect(submit).toBeEnabled();
    await expect(page.getByText("승인 완료", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("구매 완료", { exact: true })).toHaveCount(0);
    expect(reportWrites).toBe(0);
    const failed = await read<Detail>(path, teacher);
    expect(failed.status).toBe("APPROVED");
    expect(failed.transactions ?? []).toHaveLength(0);
    expect(failed.proposal?.receipts ?? []).toHaveLength(0);

    failUploads = false;
    const reported = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url() === api + "/api/v1/" + path + "/report",
    );
    await submit.click();
    expect((await reported).ok()).toBe(true);
    await expect
      .poll(async () => (await read<Detail>(path, teacher)).proposal?.receipts?.length ?? 0)
      .toBe(2);
    const saved = await read<Detail>(path, teacher);
    expect(saved.status).toBe("PURCHASED");
    expect(saved.transactions).toHaveLength(2);
    const fileIds = names.map((name, index) => {
      const transaction = saved.transactions.find((item) => item.itemNames.includes(name));
      expect(transaction).toMatchObject({ vendorId: vendor.id, amount: index === 0 ? 20 : 10 });
      expect(transaction?.receiptFileId).toEqual(expect.any(String));
      return transaction?.receiptFileId;
    });
    expect(new Set(fileIds).size).toBe(2);
    expect(saved.proposal?.receipts.map((receipt) => receipt.fileId).sort()).toEqual(
      [...fileIds].sort(),
    );
    expect(reportWrites).toBe(1);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(title, { exact: true }).first()).toBeVisible();
    for (const name of names)
      await expect(page.getByText(name, { exact: true }).first()).toBeVisible();
    await expect(submit).toHaveCount(0);
  } finally {
    await context.close();
  }
});
