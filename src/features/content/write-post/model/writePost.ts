import {
  attachPostAttachment,
  createPost,
  detachPostAttachment,
  pinPost,
  publishPost,
  updatePost,
  type PublishPostRequestDto,
} from "@fsd/entities/content/post";

import {
  assertAttachmentChangeAllowed,
  detachRemovedAttachments,
  needsDraftForAttachmentChanges,
} from "./attachmentChanges";

type WritePostParams = {
  channelId: number;
  body: PublishPostRequestDto;
  files: File[];
  removedFileIds: string[];
  isAuthor: boolean;
  errorLabel: string;
  requireUploadedFileId?: boolean;
  forceDraft?: boolean;
  createPinned?: boolean;
  pinChange?: boolean;
  pinned?: boolean;
} & ({ mode: "create" } | { mode: "update"; postId: number });

/** 첨부 변경이 있을 때 초안에서 순서대로 연결·해제한 뒤 발행한다. */
export async function writePost(params: WritePostParams) {
  const { channelId, body, files, removedFileIds, isAuthor, errorLabel } = params;
  const changes = { newFileCount: files.length, removedFileIds };
  assertAttachmentChangeAllowed({ ...changes, isEditMode: params.mode === "update", isAuthor });

  let postId: number | undefined;
  let result;
  if (params.forceDraft || needsDraftForAttachmentChanges(changes)) {
    const draftBody = { ...body, status: "DRAFT" };
    const draft =
      params.mode === "update"
        ? await updatePost({ channelId, postId: params.postId }, draftBody)
        : await createPost({ channelId }, draftBody);
    if (typeof draft.id !== "number") throw new Error(`${errorLabel} 초안을 저장하지 못했습니다.`);
    postId = draft.id;
    for (const file of files) {
      const uploaded = await attachPostAttachment({ channelId, postId }, file, file.name);
      if (params.requireUploadedFileId && !uploaded.fileId) {
        throw new Error(`${errorLabel} 파일 업로드에 실패했습니다.`);
      }
    }
    const draftId = postId;
    await detachRemovedAttachments(removedFileIds, (fileId) =>
      detachPostAttachment({ channelId, postId: draftId, fileId }),
    );
    result = await publishPost({ channelId, postId }, body);
  } else if (params.mode === "update") {
    postId = params.postId;
    result = await updatePost({ channelId, postId }, { ...body, status: "PUBLISHED" });
  } else {
    return createPost(
      { channelId },
      {
        ...body,
        status: "PUBLISHED",
        ...(params.createPinned === undefined ? {} : { isPinned: params.createPinned }),
      },
    );
  }

  if (params.pinChange) await pinPost({ channelId, postId }, { isPinned: params.pinned ?? false });
  return result;
}
