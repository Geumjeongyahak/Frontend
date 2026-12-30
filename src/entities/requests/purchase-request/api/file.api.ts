import { uploadImage } from "@fsd/shared/api";

// 구매 요청 품목 증빙 이미지를 업로드하는 요청
export async function uploadPurchaseItemImage(file: Blob, filename?: string) {
  return uploadImage("/api/v1/files/images/purchase-items", file, filename);
}

// 기존 관리자 구매 요청 영수증 이미지 업로드 경로를 호출하는 요청
export async function uploadAdminPurchaseRequestReceiptImage(file: Blob, filename?: string) {
  return uploadImage("/admin/request/purchase/purchase-requests/receipt-images", file, filename);
}
