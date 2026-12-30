import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
// Synthetic image bytes remain in memory and the isolated server's temporary storage.
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

async function write<T>(method: string, path: string, token: string, body?: object) {
  const result = await apiRequest(method, path, body, token);
  expect([200, 201], method + " " + path + " returned " + result.status).toContain(result.status);
  return result.data as T;
}

async function read<T>(path: string, token: string) {
  const result = await apiRequest("GET", path, undefined, token);
  expect(result.status, "GET " + path).toBe(200);
  return result.data as T;
}

test("mobile receipt upload failure retains input and manual retry saves each transaction", async ({
  browser,
}) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "mobile-receipt-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "모바일증빙검증교원",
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
  const vendor = await write<{ id: number; name: string }>("POST", "admin/vendors", admin, {
    name: "모바일증빙검증-" + randomUUID(),
  });
  const title = "모바일증빙검증-" + randomUUID();
  const purchase = await write<{ id: number; status: string }>(
    "POST",
    "purchase-requests",
    teacher,
    {
      title,
      content: "합성 검증 신청",
      classroomId,
      paymentType: "ACTUAL",
      items: [
        { name: "검증 노트", quantity: 1, reason: "수업 검증" },
        { name: "검증 연필", quantity: 1, reason: "수업 검증" },
      ],
    },
  );
  const path = "purchase-requests/" + purchase.id;
  const approval = await write<{ status: string }>("PATCH", "admin/" + path + "/approve", admin, {
    note: "검증 승인",
  });
  expect(approval.status).toBe("APPROVED");
  type Detail = {
    status: string;
    transactions?:
      | {
          vendorId: number;
          itemNames: string[];
          amount: number;
          receiptFileId?: string;
        }[]
      | null;
  };
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  let failedUpload = false;
  let reportWrites = 0;
  await context.route("**/*", (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (![site, api].includes(url.origin)) return route.abort();
    if (
      !failedUpload &&
      request.method() === "POST" &&
      url.pathname === "/api/v1/files/images/purchase-items"
    ) {
      failedUpload = true;
      return route.fulfill({
        status: 503,
        headers: { "access-control-allow-origin": site },
        json: { message: "합성 업로드 실패" },
      });
    }
    return route.continue();
  });
  try {
    const page = await context.newPage();
    await page.routeWebSocket("**/*", (ws) => ws.close());
    await page.addInitScript(
      ({ site, teacher }) => {
        if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", teacher);
      },
      { site, teacher },
    );
    page.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/v1/" + path + "/report"
      ) {
        reportWrites++;
      }
    });
    await page.goto(site + "/requests/payment", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: new RegExp(title) }).click();
    await page.getByRole("button", { name: "구매 완료 보고하기" }).click();
    const vendors = page.getByLabel("구매처", { exact: true });
    const prices = page.getByLabel("금액", { exact: true });
    const files = page.locator('input[type="file"][id^="payment-report-receipt-"]');
    await expect(vendors).toHaveCount(2);
    await expect(files).toHaveCount(2);
    for (let i = 0; i < 2; i++) {
      await vendors.nth(i).selectOption(String(vendor.id));
      await prices.nth(i).fill(String((i + 1) * 30));
      await files.nth(i).setInputFiles({
        name: "synthetic-" + (i + 1) + ".png",
        mimeType: "image/png",
        buffer: png,
      });
    }
    const failure = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        r.url() === api + "/api/v1/files/images/purchase-items" &&
        r.status() === 503,
    );
    await page.getByRole("button", { name: "제출", exact: true }).click();
    await failure;
    await expect(page.getByText("합성 업로드 실패", { exact: true })).toBeVisible();
    await expect(page.getByText("구매 보고를 저장했습니다.", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "제출", exact: true })).toBeVisible();
    for (let i = 0; i < 2; i++) {
      await expect(vendors.nth(i)).toHaveValue(String(vendor.id));
      await expect(prices.nth(i)).toHaveValue(String((i + 1) * 30));
      expect(await files.nth(i).evaluate((input: HTMLInputElement) => input.files?.length)).toBe(1);
      expect(await files.nth(i).evaluate((input: HTMLInputElement) => input.files?.[0]?.name)).toBe(
        "synthetic-" + (i + 1) + ".png",
      );
    }
    expect(failedUpload).toBe(true);
    expect(reportWrites).toBe(0);
    const before = await read<Detail>(path, teacher);
    expect(before.status).toBe("APPROVED");
    expect(before.transactions ?? []).toHaveLength(0);

    const saved = page.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        new URL(r.url()).pathname === "/api/v1/" + path + "/report",
    );
    await page.getByRole("button", { name: "제출", exact: true }).click();
    expect((await saved).ok()).toBe(true);
    await expect(page.getByText("구매 보고를 저장했습니다.", { exact: true })).toBeVisible();
    expect(reportWrites).toBe(1);
    const after = await read<Detail>(path, teacher);
    expect(after.status).toBe("PURCHASED");
    expect(after.transactions).toHaveLength(2);
    for (const [name, amount] of [
      ["검증 노트", 30],
      ["검증 연필", 60],
    ] as const) {
      const transaction = after.transactions?.find((item) => item.itemNames.includes(name));
      expect(transaction).toMatchObject({ vendorId: vendor.id, itemNames: [name], amount });
      expect(transaction?.receiptFileId).toEqual(expect.any(String));
    }
    expect(new Set(after.transactions?.map((item) => item.receiptFileId)).size).toBe(2);
    await expect(page.getByRole("link", { name: "영수증", exact: true })).toHaveCount(2);
  } finally {
    await context.close();
  }
});
