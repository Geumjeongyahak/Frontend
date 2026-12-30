import { configureAuth } from "@fsd/_app/bootstrap";
import { uploadImage } from "@fsd/shared/api/file";

configureAuth();

export {
  uploadDriveFile,
  uploadAttachment,
  getAttachmentDownloadUrl,
  deleteAttachment,
} from "@fsd/shared/api/file";

export {
  uploadPurchaseItemImage,
  uploadAdminPurchaseRequestReceiptImage,
} from "@fsd/entities/requests/purchase-request";

// 사용자 프로필 이미지를 업로드하는 요청
export async function uploadProfileImage(file: Blob, filename?: string) {
  return uploadImage("/api/v1/files/images/profile", file, filename);
}

// 게시글 본문용 이미지를 업로드하는 요청
export async function uploadPostImage(file: Blob, filename?: string) {
  return uploadImage("/api/v1/files/images/posts", file, filename);
}

// 사이트 콘텐츠 이미지를 업로드하는 요청
export async function uploadSiteContentImage(file: Blob, filename?: string) {
  return uploadImage("/api/v1/files/images/site-contents", file, filename);
}

// 기존 관리자 구매처 영수증 이미지 업로드 경로를 호출하는 요청
export async function uploadAdminVendorReceiptImage(file: Blob, filename?: string) {
  return uploadImage("/admin/request/purchase/vendors/receipt-images", file, filename);
}
