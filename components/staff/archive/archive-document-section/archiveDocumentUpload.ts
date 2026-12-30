import type { PostDetailResponseDto } from "@/api/post/post.dto";
import { writePost } from "@fsd/features/content/write-post";

type PublishArchivePostWithNewFilesParams = {
  channelId: number;
  title: string;
  contentHtml: string;
  allowComment: boolean;
  isPinned: boolean;
  files: File[];
  /** 화면에서 뺀 기존 첨부. 초안 상태에서 연결을 해제한다. */
  removedFileIds?: string[];
  errorLabel: string;
} & ({ mode: "create" } | { mode: "update"; postId: number; initialPinned: boolean });

/** 자료실은 업로드 응답의 파일 ID를 확인한 뒤 발행한다. */
export async function publishArchivePostWithNewFiles(
  params: PublishArchivePostWithNewFilesParams,
): Promise<PostDetailResponseDto> {
  return writePost({
    channelId: params.channelId,
    body: {
      title: params.title,
      contentHtml: params.contentHtml,
      allowComment: params.allowComment,
    },
    files: params.files,
    removedFileIds: params.removedFileIds ?? [],
    isAuthor: true,
    errorLabel: params.errorLabel,
    requireUploadedFileId: true,
    forceDraft: true,
    createPinned: params.isPinned,
    pinned: params.isPinned,
    pinChange:
      params.mode === "create" ? params.isPinned : params.isPinned !== params.initialPinned,
    ...(params.mode === "update" ? { mode: "update", postId: params.postId } : { mode: "create" }),
  });
}
