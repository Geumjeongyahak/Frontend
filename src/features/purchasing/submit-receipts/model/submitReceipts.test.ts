import { beforeEach, expect, it, vi } from "vitest";
import { uploadReceiptFiles, updatePurchaseReceipts } from "./submitReceipts";

const api = vi.hoisted(() => ({ upload: vi.fn(), update: vi.fn(), adminUpdate: vi.fn() }));
vi.mock("@fsd/entities/requests/purchase-request", () => ({
  uploadPurchaseItemImage: api.upload,
  updatePurchaseItemReceipts: api.update,
  updateAdminPurchaseItemReceipts: api.adminUpdate,
}));

beforeEach(() => vi.resetAllMocks());

it("파일 순서와 빈 항목을 유지하며 업로드한다", async () => {
  const first = new File(["a"], "a.png");
  const second = new File(["b"], "b.png");
  api.upload.mockResolvedValueOnce({ fileId: "a" }).mockResolvedValueOnce({ fileId: "b" });
  await expect(uploadReceiptFiles([first, null, second], "staff")).resolves.toEqual([
    "a",
    null,
    "b",
  ]);
  expect(api.upload.mock.calls).toEqual([
    [first, "a.png"],
    [second, "b.png"],
  ]);
});

it("PC는 ID 누락을 오류로 처리하고 모바일은 null을 사용한다", async () => {
  const file = new File(["a"], "a.png");
  api.upload.mockResolvedValue({});
  await expect(uploadReceiptFiles([file], "staff")).rejects.toThrow(
    "영수증 파일 업로드에 실패했습니다.",
  );
  await expect(uploadReceiptFiles([file], "mobile")).resolves.toEqual([null]);
  api.upload.mockRejectedValue(new Error("업로드 실패"));
  await expect(uploadReceiptFiles([file], "mobile")).rejects.toThrow("업로드 실패");
});

it.each([true, false])("수정 권한에 따라 API를 선택한다 (%s)", async (isAdmin) => {
  const body = { transactions: [{ vendorId: 1, itemNames: ["교재"], amount: 30 }] };
  const selected = isAdmin ? api.adminUpdate : api.update;
  selected.mockResolvedValue({ id: 12 });
  await expect(updatePurchaseReceipts({ requestId: 12, body, isAdmin })).resolves.toEqual({
    id: 12,
  });
  expect(selected).toHaveBeenCalledWith({ requestId: 12 }, body);
  expect(isAdmin ? api.update : api.adminUpdate).not.toHaveBeenCalled();
});
