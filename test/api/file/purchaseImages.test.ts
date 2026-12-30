import "@/test/setup";
import {
  uploadAdminPurchaseRequestReceiptImage as entityAdminUpload,
  uploadPurchaseItemImage as entityItemUpload,
} from "@fsd/entities/requests/purchase-request";

import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { server } from "@/mocks/server";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { setAccessToken } from "@/api/client/tokenStorage";
import {
  uploadAdminPurchaseRequestReceiptImage,
  uploadPurchaseItemImage,
} from "@/api/file/file.api";

afterEach(() => vi.restoreAllMocks());

it.each([
  ["/api/v1/files/images/purchase-items", uploadPurchaseItemImage],
  [
    "/admin/request/purchase/purchase-requests/receipt-images",
    uploadAdminPurchaseRequestReceiptImage,
  ],
])("%s 구매 이미지의 인증과 multipart 계약을 유지한다", async (path, upload) => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const append = vi.spyOn(FormData.prototype, "append");
  const file = new File(["proof-data"], "proof.png", { type: "image/png" });
  let calls = 0;
  server.use(
    http.post(API_BASE_URL + path, async ({ request }) => {
      calls++;
      expect(request.headers.get("authorization")).toBe("Bearer " + VALID_ACCESS_TOKEN);
      expect(request.headers.get("content-type")).toMatch(/multipart\/form-data.*boundary=/i);
      const body = await request.text();
      expect(body).toContain('name="file"');
      expect(body).toContain("Content-Type: image/png");
      return HttpResponse.json({ fileId: "proof-id" });
    }),
  );
  await expect(upload(file, "proof.png")).resolves.toEqual({ fileId: "proof-id" });
  expect(calls).toBe(1);
  expect(append).toHaveBeenCalledWith("file", file, "proof.png");
});

it.each([
  ["/api/v1/files/images/purchase-items", uploadPurchaseItemImage],
  [
    "/admin/request/purchase/purchase-requests/receipt-images",
    uploadAdminPurchaseRequestReceiptImage,
  ],
])("%s 업로드 권한 오류를 전달한다", async (path, upload) => {
  setAccessToken(VALID_ACCESS_TOKEN);
  server.use(
    http.post(API_BASE_URL + path, () =>
      HttpResponse.json({ message: "권한 없음" }, { status: 403 }),
    ),
  );
  await expect(upload(new Blob(["proof"]), "proof.png")).rejects.toMatchObject({
    response: { status: 403 },
  });
});

it("기존 경로는 Entity 공개 함수를 재노출한다", () => {
  expect(uploadPurchaseItemImage).toBe(entityItemUpload);
  expect(uploadAdminPurchaseRequestReceiptImage).toBe(entityAdminUpload);
});
