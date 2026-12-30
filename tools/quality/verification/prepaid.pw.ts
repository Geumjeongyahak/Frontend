import http from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import nodePath from "node:path";
import { inflateRawSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "../browser/isolated-api";

const site = "http://127.0.0.1:3000";
const api = "http://127.0.0.1:18080";
// A synthetic one-pixel PNG, kept entirely in memory.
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

// Direct loopback HTTP avoids proxy configuration and redirects.
function uploadReceipt(token: string): Promise<{ fileId: string; contentType: string }> {
  const boundary = "----isolated-" + randomUUID();
  const payload = Buffer.concat([
    Buffer.from(
      "--" +
        boundary +
        '\r\nContent-Disposition: form-data; name="file"; filename="synthetic.png"\r\nContent-Type: image/png\r\n\r\n',
    ),
    png,
    Buffer.from("\r\n--" + boundary + "--\r\n"),
  ]);
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: 18080,
        path: "/api/v1/files/images/purchase-items",
        method: "POST",
        agent: false,
        timeout: 10000,
        headers: {
          Authorization: "Bearer " + token,
          "Content-Type": "multipart/form-data; boundary=" + boundary,
          "Content-Length": payload.length,
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          if (response.statusCode !== 201) {
            reject(new Error("Synthetic receipt upload returned " + response.statusCode));
            return;
          }
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
          } catch {
            reject(new Error("Invalid receipt response"));
          }
        });
      },
    );
    request.on("timeout", () => request.destroy());
    request.on("error", () => reject(new Error("Isolated receipt upload unavailable")));
    request.end(payload);
  });
}

// Read the small DOCX archive using its central directory, including deflated entries.
function docxEntries(bytes: Buffer): Map<string, Buffer> {
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > bytes.length) throw new Error("Invalid DOCX ZIP directory");
  const count = bytes.readUInt16LE(end + 10);
  let offset = bytes.readUInt32LE(end + 16);
  const entries = new Map<string, Buffer>();
  for (let i = 0; i < count; i++) {
    if (offset + 46 > bytes.length || bytes.readUInt32LE(offset) !== 0x02014b50)
      throw new Error("Invalid DOCX ZIP entry");
    const method = bytes.readUInt16LE(offset + 10);
    const size = bytes.readUInt32LE(offset + 20);
    const nameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const local = bytes.readUInt32LE(offset + 42);
    const name = bytes.toString("utf8", offset + 46, offset + 46 + nameLength);
    if (local + 30 > bytes.length || bytes.readUInt32LE(local) !== 0x04034b50)
      throw new Error("Invalid DOCX local entry");
    const start = local + 30 + bytes.readUInt16LE(local + 26) + bytes.readUInt16LE(local + 28);
    if (start + size > bytes.length || ![0, 8].includes(method))
      throw new Error("Unsupported DOCX ZIP entry");
    const compressed = bytes.subarray(start, start + size);
    entries.set(name, method === 8 ? inflateRawSync(compressed) : compressed);
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

test("prepaid confirmation preserves the expected vendor balance", async ({ browser }) => {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "prepaid-" + randomUUID() + "@example.test";
  await write("POST", "users", admin, {
    email,
    password: "BrowserOnly1!",
    name: "선금검증교원",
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
  const vendor = await write<{ id: number }>("POST", "admin/vendors", admin, {
    name: "선금검증-" + randomUUID(),
  });
  const vendorPath = "admin/vendors/" + vendor.id;
  await write("POST", vendorPath + "/charges", admin, { amount: 100, memo: "검증 초기 잔액" });
  expect((await read<{ balance: number }>(vendorPath, admin)).balance).toBe(100);
  type History = {
    id: number;
    type: string;
    amount: number;
    balanceAfter: number;
    purchaseRequestId: number | null;
  };
  const initial = await read<History[]>(vendorPath + "/histories", admin);
  const department = await write<{ id: number }>("POST", "departments", admin, {
    name: "증빙검증부",
    description: "합성 부서",
  });
  type Detail = {
    status: string;
    totalPrice: number;
    paymentType: string;
    items: { name: string; paymentType?: string }[];
    transactions: { vendorId: number; amount: number; receiptFileId: string }[];
    proposal: {
      items: { content: string; quantity: number; estimatedUnitPrice: number }[];
      proposalAmount: number;
      receipts: { fileId: string }[];
    };
  };
  async function seed(content = "검증 신청") {
    const title = "선금 검증 " + randomUUID();
    const purchase = await write<{ id: number; status: string }>(
      "POST",
      "purchase-requests",
      teacher,
      {
        title,
        content,
        classroomId,
        paymentType: "PREPAID",
        items: [{ name: "검증 노트", quantity: 1, reason: "수업 검증" }],
      },
    );
    const path = "purchase-requests/" + purchase.id;
    const adminPath = "admin/" + path;
    const date = new Date().toISOString().slice(0, 10);
    await write("PUT", path + "/proposal", teacher, {
      requestDepartmentId: department.id,
      proposalTitle: "선금 검증 품의",
      resolutionTitle: "선금 검증 결의",
      completionDate: date,
      proposalDate: date,
      proposalAmount: 30,
      paymentAccount: "NATIONAL_SUBSIDY_04",
      items: [{ content: "검증 노트", specification: "권", quantity: 1, estimatedUnitPrice: 30 }],
    });
    const receipt = await uploadReceipt(teacher);
    expect(receipt).toMatchObject({ contentType: "image/png", fileId: expect.any(String) });
    await write("POST", path + "/proposal/receipts", teacher, { fileId: receipt.fileId });
    expect(
      (
        await write<{ status: string }>("PATCH", adminPath + "/approve", admin, {
          note: "검증 승인",
        })
      ).status,
    ).toBe("APPROVED");
    expect(
      (
        await write<{ status: string }>("POST", path + "/report", teacher, {
          transactions: [
            {
              vendorId: vendor.id,
              itemNames: ["검증 노트"],
              amount: 30,
              paymentMethod: "CARD",
              receiptFileId: receipt.fileId,
            },
          ],
        })
      ).status,
    ).toBe("PURCHASED");
    return { purchase, path, receipt, adminPath, title };
  }
  const { purchase, path, receipt, adminPath, title } = await seed();
  const reported = await read<Detail>(adminPath, admin);
  expect(reported).toMatchObject({ status: "PURCHASED", paymentType: "PREPAID", totalPrice: 30 });
  expect(reported.proposal).toMatchObject({
    proposalAmount: 30,
    receipts: [{ fileId: receipt.fileId }],
  });
  expect(reported.transactions).toMatchObject([
    { vendorId: vendor.id, amount: 30, receiptFileId: receipt.fileId },
  ]);

  const context = await browser.newContext({
    locale: "ko-KR",
    timezoneId: "Asia/Seoul",
    serviceWorkers: "block",
  });
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  const openSession = async (token: string) => {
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
    const mobile = await openSession(teacher);
    await mobile.setViewportSize({ width: 390, height: 844 });
    await mobile.goto(site + "/requests/payment", { waitUntil: "networkidle" });
    await mobile.getByRole("button", { name: "작성", exact: true }).click();
    await expect(mobile.getByText("선금 결제 요청은 PC에서만 가능합니다.")).toBeVisible();
    await expect(mobile.getByLabel("결제 유형")).toHaveValue("실 결제");
    await mobile.getByRole("button", { name: "닫기", exact: true }).click();
    const mobileRequest = mobile.getByRole("button").filter({ hasText: title });
    await expect(mobileRequest).toContainText("구매 완료");
    await mobileRequest.click();
    await expect(mobile.getByText("구매 보고 내역", { exact: true })).toBeVisible();
    await expect(mobile.getByRole("link", { name: "영수증", exact: true })).toBeVisible();
    await mobile.close();

    // Both roles can enter the purchased proposal editor, but document requests
    // use the role-specific endpoint. Cancel without changing the shared fixture.
    for (const [token, prefix] of [
      [teacher, ""],
      [admin, "admin/"],
    ] as const) {
      const detail = await openSession(token);
      await detail.setViewportSize({ width: 1440, height: 960 });
      await detail.goto(site + "/staff/finance-management/" + purchase.id, {
        waitUntil: "networkidle",
      });
      await expect(
        detail.getByRole("link", { name: "synthetic.png 다운로드" }).first(),
      ).toBeVisible();
      await expect(detail.getByRole("button", { name: "결의서 출력", exact: true })).toBeDisabled();
      const edit = detail.getByRole("button", { name: "수정", exact: true }).first();
      await expect(edit).toBeEnabled();
      await edit.click();
      await expect(detail.getByText("영수증 첨부", { exact: true })).toBeVisible();
      await expect(detail.getByLabel("제목 (관리자 승인 후 수정 불가)")).toBeDisabled();
      await detail.getByRole("button", { name: "취소", exact: true }).first().click();
      const proposalResponse = detail.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname === "/api/v1/" + prefix + path + "/proposal-document",
      );
      const download = detail.waitForEvent("download");
      await detail.getByRole("button", { name: "품의서 출력", exact: true }).click();
      expect((await proposalResponse).ok()).toBe(true);
      expect((await download).suggestedFilename()).toBe("품의서.docx");
      await detail.close();
    }

    const page = await openSession(admin);
    const writes: string[] = [];
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin !== api) return;
      if (
        request.method() === "POST" &&
        url.pathname.endsWith("/vendors/" + vendor.id + "/charges")
      )
        writes.push("charge");
      if (
        request.method() === "PATCH" &&
        url.pathname.endsWith("/purchase-requests/" + purchase.id + "/confirm")
      )
        writes.push("confirm");
    });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.goto(site + "/admin", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "결제 요청 관리", exact: true }).click();
    await page.getByRole("row").filter({ hasText: title }).click();
    await page.getByRole("button", { name: "결제 확인", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const confirmUrl = api + "/api/v1/" + adminPath + "/confirm";
    await page.route(
      confirmUrl,
      (route) => route.fulfill({ status: 503, json: { message: "합성 확인 실패" } }),
      { times: 1 },
    );
    const failed = page.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url() === confirmUrl,
    );
    await dialog.getByRole("button", { name: "확인", exact: true }).click();
    expect((await failed).status()).toBe(503);
    await expect(dialog).toBeHidden();
    const retryButton = page.getByRole("button", { name: "결제 확인", exact: true });
    await expect(retryButton).toBeEnabled();
    expect((await read<Detail>(adminPath, admin)).status).toBe("PURCHASED");
    expect((await read<{ balance: number }>(vendorPath, admin)).balance).toBe(100);
    expect(await read<History[]>(vendorPath + "/histories", admin)).toEqual(initial);
    expect(writes).toEqual(["confirm"]);
    writes.length = 0;
    await retryButton.click();
    await expect(dialog).toBeVisible();
    const confirmed = page.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url().endsWith("/" + purchase.id + "/confirm"),
    );
    await dialog.getByRole("button", { name: "확인", exact: true }).click();
    expect((await confirmed).ok()).toBe(true);
    await expect(page.getByText("구매 요청을 결제 확인했습니다.", { exact: true })).toBeVisible();
    const final = await read<Detail>(adminPath, admin);
    const balance = await read<{ balance: number }>(vendorPath, admin);
    const histories = await read<History[]>(vendorPath + "/histories", admin);
    const previous = new Set(initial.map((h) => h.id));
    const added = histories.filter((h) => !previous.has(h.id));
    console.log(
      JSON.stringify({
        expectedBalance: 130,
        actualBalance: balance.balance,
        writes,
        addedCount: added.length,
        amounts: added.map((h) => h.amount),
      }),
    );
    expect(final.status).toBe("CONFIRMED");
    expect(balance.balance).toBe(130);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({
      type: "CHARGE",
      amount: 30,
      balanceAfter: 130,
      purchaseRequestId: purchase.id,
    });
    expect(writes).toEqual(["confirm"]);
    const repeat = await apiRequest("PATCH", adminPath + "/confirm", undefined, admin);
    expect(repeat.status).toBe(409);
    expect((await read<{ balance: number }>(vendorPath, admin)).balance).toBe(130);
    expect(await read<History[]>(vendorPath + "/histories", admin)).toEqual(histories);
    // Switch to the requester session after the administrator has finished.
    await page.close();
    const staff = await openSession(teacher);
    await staff.goto(site + "/staff/finance-management/" + purchase.id, {
      waitUntil: "networkidle",
    });
    await expect(staff.getByRole("link", { name: "synthetic.png 다운로드" }).first()).toBeVisible();
    await expect(staff.getByRole("button", { name: "수정", exact: true }).first()).toBeDisabled();
    await expect(staff.getByRole("button", { name: "결의서 출력", exact: true })).toBeEnabled();

    const failedDocumentUrl = api + "/api/v1/" + path + "/proposal-document";
    const blockedDownloads: string[] = [];
    const recordDownload = () => blockedDownloads.push("download");
    staff.on("download", recordDownload);
    await staff.route(
      failedDocumentUrl,
      (route) => route.fulfill({ status: 503, json: { message: "문서 출력에 실패했습니다." } }),
      { times: 1 },
    );
    const failedDocument = staff.waitForResponse(
      (r) => r.request().method() === "POST" && r.url() === failedDocumentUrl,
    );
    await staff.getByRole("button", { name: "품의서 출력", exact: true }).click();
    expect((await failedDocument).status()).toBe(503);
    await expect(staff.getByText("문서 출력에 실패했습니다.", { exact: true })).toBeVisible();
    expect(blockedDownloads).toEqual([]);
    staff.off("download", recordDownload);
    const temp = await mkdtemp(nodePath.join(os.tmpdir(), "isolated-prepaid-docx-"));
    try {
      for (const [label, endpoint, filename] of [
        ["품의서 출력", "proposal-document", "품의서.docx"],
        ["결의서 출력", "resolution-document", "결의서.docx"],
      ] as const) {
        const button = staff.getByRole("button", { name: label, exact: true });
        await expect(button).toBeEnabled();
        const responsePromise = staff.waitForResponse(
          (r) =>
            r.request().method() === "POST" && r.url().endsWith("/" + purchase.id + "/" + endpoint),
        );
        const downloadPromise = staff.waitForEvent("download");
        await button.click();
        const response = await responsePromise;
        expect(response.ok()).toBe(true);
        expect(response.headers()["content-type"]?.split(";")[0]).toBe(
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        );
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toBe(filename);
        const target = nodePath.join(temp, filename);
        await download.saveAs(target);
        const bytes = await readFile(target);
        expect(bytes.equals(await response.body())).toBe(true);
        const entries = docxEntries(bytes);
        expect(entries.has("[Content_Types].xml")).toBe(true);
        expect(entries.has("word/document.xml")).toBe(true);
        if (endpoint === "resolution-document") {
          expect(
            [...entries].some(
              ([name, content]) => name.startsWith("word/media/") && content.equals(png),
            ),
          ).toBe(true);
        }
      }
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
    await staff.close();
    const adminDetail = await openSession(admin);
    await adminDetail.goto(site + "/staff/finance-management/" + purchase.id, {
      waitUntil: "networkidle",
    });
    await expect(
      adminDetail.getByRole("link", { name: "synthetic.png 다운로드" }).first(),
    ).toBeVisible();
    await expect(
      adminDetail.getByRole("button", { name: "수정", exact: true }).first(),
    ).toBeDisabled();
    const resolution = adminDetail.waitForResponse(
      (r) =>
        r.request().method() === "POST" &&
        new URL(r.url()).pathname === "/api/v1/" + adminPath + "/resolution-document",
    );
    const adminDownload = adminDetail.waitForEvent("download");
    await adminDetail.getByRole("button", { name: "결의서 출력", exact: true }).click();
    expect((await resolution).ok()).toBe(true);
    expect((await adminDownload).suggestedFilename()).toBe("결의서.docx");
    await adminDetail.close();
  } finally {
    await context.close();
  }
  async function checkReplacementFailure(withProductSection: boolean) {
    const content = withProductSection
      ? [
          "분반: 테스트분반",
          "신청자: 구매검증교원",
          "결제 유형: 선금 결제",
          "",
          "[품의 개요]",
          "검증 신청",
          "",
          "[예산 내역]",
          "1. 세부사업: 검증 / 세부 항목: 수업 / 산출 내역: 검증 노트",
          "",
          "[품목 내역]",
          "1. 내용: 검증 노트 / 규격: 권 / 수량: 1 / 예상 단가: 30 / 예상 금액: 30",
        ].join("\n")
      : "검증 신청";
    const { purchase, path, receipt, adminPath } = await seed(content);
    const original = await read<Detail>(path, teacher);
    expect(original.proposal.items).toHaveLength(1);
    const edit = await browser.newContext({
      locale: "ko-KR",
      timezoneId: "Asia/Seoul",
      serviceWorkers: "block",
    });
    try {
      await edit.route("**/*", (route) =>
        [site, api].includes(new URL(route.request().url()).origin)
          ? route.continue()
          : route.abort(),
      );
      const editor = await edit.newPage();
      await editor.routeWebSocket("**/*", (ws) => ws.close());
      await editor.addInitScript(
        ({ site, teacher }) => {
          if (location.origin === site) localStorage.setItem("geumjeongyahak.accessToken", teacher);
        },
        { site, teacher },
      );
      await editor.goto(site + "/staff/finance-management/" + purchase.id, {
        waitUntil: "networkidle",
      });
      await editor.getByRole("button", { name: "수정", exact: true }).first().click();
      const files = editor.locator('input[type="file"][name="files"]');
      await files.setInputFiles(
        ["one.png", "two.png"].map((name) => ({ name, mimeType: "image/png", buffer: png })),
      );
      await expect(editor.getByText("one.png", { exact: true }).first()).toBeVisible();
      const attachUrl = api + "/api/v1/" + path + "/proposal/receipts";
      let attaches = 0,
        removals = 0;
      editor.on("request", (request) => {
        if (request.method() === "DELETE" && request.url().startsWith(attachUrl + "/")) removals++;
      });
      await editor.route(attachUrl, (route) => {
        if (route.request().method() !== "POST" || ++attaches !== 2) return route.continue();
        return route.fulfill({ status: 503, json: { message: "합성 연결 실패" } });
      });
      const failedAttach = editor.waitForResponse(
        (r) => r.url() === attachUrl && r.status() === 503,
      );
      await editor.getByRole("button", { name: "수정 완료", exact: true }).click();
      await failedAttach;
      await expect(editor.getByText("합성 연결 실패", { exact: true })).toBeVisible();
      expect(attaches).toBe(2);
      expect(removals).toBe(0);
      await expect(editor.getByRole("button", { name: "수정 완료", exact: true })).toBeVisible();
      const partial = await read<Detail>(path, teacher);
      expect(partial.proposal.receipts).toHaveLength(2);
      if (withProductSection) {
        expect(partial.proposal.items).toMatchObject([
          { content: "검증 노트", quantity: 1, estimatedUnitPrice: 30 },
        ]);
      } else {
        // The current editor reads products from the formatted content section.
        expect(partial.proposal.items).toEqual([]);
        const result = await apiRequest("PATCH", adminPath + "/confirm", undefined, admin);
        expect(result.status).toBe(409);
        expect(result.data).toMatchObject({ title: "PR-021" });
      }
      expect(partial.proposal.receipts.some((r) => r.fileId === receipt.fileId)).toBe(true);
    } finally {
      await edit.close();
    }
  }
  await checkReplacementFailure(true);
  await checkReplacementFailure(false);
});
