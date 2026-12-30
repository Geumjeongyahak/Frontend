import { uploadImage } from "@fsd/shared/api";

export async function uploadProfileImage(file: Blob, filename?: string) {
  return uploadImage("/api/v1/files/images/profile", file, filename);
}
