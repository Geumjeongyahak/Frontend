import { uploadImage } from "@fsd/shared/api";

export async function uploadAdminVendorReceiptImage(file: Blob, filename?: string) {
  return uploadImage("/admin/request/purchase/vendors/receipt-images", file, filename);
}
