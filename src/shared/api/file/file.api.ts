import { authClient } from "../http";
import type {
  DriveFileUploadPathParamsDto,
  DriveFileUploadQueryParamsDto,
  FileDownloadUrlResponseDto,
  FilePathParamsDto,
  FileUploadResponseDto,
} from "./file.dto";

function createMultipartFormData(file: Blob, filename?: string) {
  const formData = new FormData();

  if (filename) {
    formData.append("file", file, filename);
  } else {
    formData.append("file", file);
  }

  return formData;
}

export async function uploadImage(endpoint: string, file: Blob, filename?: string) {
  const response = await authClient.post<FileUploadResponseDto>(
    endpoint,
    createMultipartFormData(file, filename),
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );

  return response.data;
}

// 백엔드를 통해 Shared Drive 대상 폴더로 파일을 직접 업로드하는 요청
export async function uploadDriveFile(
  pathParams: DriveFileUploadPathParamsDto,
  file: Blob,
  query?: DriveFileUploadQueryParamsDto,
  filename?: string,
) {
  const response = await authClient.post<FileUploadResponseDto>(
    `/api/v1/files/drive/${pathParams.target}`,
    createMultipartFormData(file, filename),
    {
      params: query,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    },
  );

  return response.data;
}

// 일반 첨부파일을 업로드하는 요청
export async function uploadAttachment(file: Blob, filename?: string) {
  const response = await authClient.post<FileUploadResponseDto>(
    "/api/v1/files/attachments",
    createMultipartFormData(file, filename),
    {
      // Clear the JSON default so Axios/browser can generate the multipart boundary.
      headers: {
        "Content-Type": undefined,
      },
    },
  );

  return response.data;
}

// 첨부파일 다운로드 URL을 조회하는 요청
export async function getAttachmentDownloadUrl(pathParams: FilePathParamsDto) {
  const response = await authClient.get<FileDownloadUrlResponseDto>(
    `/api/v1/files/attachments/${pathParams.fileId}/download-url`,
  );

  return response.data;
}

// 첨부파일을 삭제하는 요청
export async function deleteAttachment(pathParams: FilePathParamsDto) {
  await authClient.delete(`/api/v1/files/attachments/${pathParams.fileId}`);
}

// 게시글 본문용 이미지를 업로드하는 요청
export async function uploadPostImage(file: Blob, filename?: string) {
  return uploadImage("/api/v1/files/images/posts", file, filename);
}
