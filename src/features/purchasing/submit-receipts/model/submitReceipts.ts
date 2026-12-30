import {
  uploadPurchaseItemImage,
  updateAdminPurchaseItemReceipts,
  updatePurchaseItemReceipts,
  type ReportPurchaseRequestDto,
} from "@fsd/entities/requests/purchase-request";

export async function uploadReceiptFiles(
  files: readonly (File | null)[],
  source: "staff" | "mobile",
) {
  return Promise.all(
    files.map(async (file) => {
      if (!file) return null;
      const uploaded = await uploadPurchaseItemImage(file, file.name);
      if (source === "staff" && !uploaded.fileId) {
        throw new Error("영수증 파일 업로드에 실패했습니다.");
      }
      return uploaded.fileId ?? null;
    }),
  );
}

export function updatePurchaseReceipts({
  requestId,
  body,
  isAdmin,
}: {
  requestId: number;
  body: ReportPurchaseRequestDto;
  isAdmin: boolean;
}) {
  return isAdmin
    ? updateAdminPurchaseItemReceipts({ requestId }, body)
    : updatePurchaseItemReceipts({ requestId }, body);
}
