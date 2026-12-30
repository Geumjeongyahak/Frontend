import "@/test/setup";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { uploadProfileImage } from "@fsd/entities/organization/user";
import { uploadAdminVendorReceiptImage } from "@fsd/entities/vendor";
import { server } from "@/mocks/server";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";

afterEach(() => vi.restoreAllMocks());

it.each([
  ["/api/v1/files/images/profile", uploadProfileImage],
  ["/admin/request/purchase/vendors/receipt-images", uploadAdminVendorReceiptImage],
])("%s 사진의 인증과 multipart 계약을 유지한다", async (path, upload) => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const append = vi.spyOn(FormData.prototype, "append");
  const file = new File(["image-data"], "image.png", { type: "image/png" });
  let calls = 0;
  server.use(
    http.post(API_BASE_URL + path, async ({ request }) => {
      calls++;
      expect(request.headers.get("authorization")).toBe("Bearer " + VALID_ACCESS_TOKEN);
      expect(request.headers.get("content-type")).toMatch(/multipart\/form-data.*boundary=/i);
      const body = await request.text();
      expect(body).toContain('name="file"');
      expect(body).toContain("Content-Type: image/png");
      return HttpResponse.json({ fileId: "image-id" });
    }),
  );
  await expect(upload(file, "image.png")).resolves.toEqual({ fileId: "image-id" });
  expect(calls).toBe(1);
  expect(append).toHaveBeenCalledWith("file", file, "image.png");
});

it.each([
  ["/api/v1/files/images/profile", uploadProfileImage],
  ["/admin/request/purchase/vendors/receipt-images", uploadAdminVendorReceiptImage],
])("%s 업로드 거절을 전달한다", async (path, upload) => {
  setAccessToken(VALID_ACCESS_TOKEN);
  server.use(http.post(API_BASE_URL + path, () => HttpResponse.json({}, { status: 403 })));
  await expect(upload(new Blob(["image"]))).rejects.toMatchObject({ response: { status: 403 } });
});
