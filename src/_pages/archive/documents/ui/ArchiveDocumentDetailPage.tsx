"use client";

import { useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import styled, { css } from "styled-components";
import { getChannels } from "@fsd/entities/content/channel";
import { deletePost, getPost } from "@fsd/entities/content/post";
import { writePost } from "@fsd/features/content/write-post";
import type { PostAttachmentInfoDto } from "@fsd/entities/content/post";
import { ToastEditorField } from "@fsd/shared/ui/rich-text";
import { ToastViewerField } from "@fsd/shared/ui/rich-text";
import { AttachmentDownloadList, AttachmentEditorPanel } from "@fsd/shared/ui/attachment-field";
import { FileUploadProgressNotice } from "@fsd/shared/ui";
import { resolveArchiveChannel } from "@fsd/entities/content/channel";
import { PostComments } from "@fsd/widgets/content/post-comments";
import {
  ActionLink,
  CheckboxInput,
  CheckboxLabel,
  ContentStack,
  DocumentSection,
  FieldBox,
  Label,
  MetaBar,
  OptionRow,
  StateMessage,
  Toolbar,
  ToolbarRight,
  ViewerBox,
} from "@fsd/shared/ui/board-document";
import type { ArchiveDocumentSession } from "../model/archiveDocumentSession";
import type { ArchiveDocumentConfig } from "@fsd/entities/content/channel";
import { handlePostDeleteSuccess } from "@fsd/entities/content/post";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { postQueryKeys } from "@fsd/entities/content/post";
import { colors, radii, spacing, typography } from "@fsd/shared/config";
import { formatUtcToKstShortDate } from "@fsd/shared/lib";

export type ArchiveDocumentDetailPageProps = {
  session: ArchiveDocumentSession;
  config: ArchiveDocumentConfig;
  postId: number;
  channelId?: number;
};

export function ArchiveDocumentDetailPage({
  session,
  config,
  postId,
  channelId: initialChannelId,
}: ArchiveDocumentDetailPageProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = session;
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editAllowComment, setEditAllowComment] = useState(true);
  const [editIsPinned, setEditIsPinned] = useState(false);
  const [editFiles, setEditFiles] = useState<File[]>([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>([]);
  const [editableAttachments, setEditableAttachments] = useState<PostAttachmentInfoDto[]>([]);
  const [isUploadingFiles, setIsUploadingFiles] = useState(false);
  const shouldShowUploadToastRef = useRef(false);

  const channelsQuery = useQuery({
    queryKey: ["staff", "archive", "channels"],
    queryFn: () => getChannels({ isActive: true }),
    enabled: typeof initialChannelId !== "number",
    retry: false,
  });

  const channel = resolveArchiveChannel(channelsQuery.data, config);
  const channelId =
    initialChannelId ?? channel?.id ?? (channelsQuery.isError ? config.channelId : undefined);
  const hasChannelId = typeof channelId === "number" && Number.isFinite(channelId);

  const deletePostMutation = useMutation({
    mutationFn: () => deletePost({ channelId: channelId ?? 0, postId }),
    onMutate: async () => {
      if (!hasChannelId) return;

      await queryClient.cancelQueries({
        queryKey: postQueryKeys.boardDetail(channelId, postId),
      });
    },
    onSuccess: () => {
      if (!hasChannelId) return;

      handlePostDeleteSuccess(queryClient, {
        channelId,
        postId,
        redirect: () => router.replace(config.listPath),
      });
    },
  });

  const isDeletingPost = deletePostMutation.isPending || deletePostMutation.isSuccess;

  const postQuery = useQuery({
    queryKey: postQueryKeys.boardDetail(channelId ?? 0, postId),
    queryFn: () => getPost({ channelId: channelId ?? 0, postId }),
    enabled: hasChannelId && !isDeletingPost,
    retry: false,
  });

  const visiblePost = postQuery.data;
  const date = formatUtcToKstShortDate(visiblePost?.createdAt ?? visiblePost?.updatedAt);
  const title = visiblePost?.title ?? "제목";
  const author = visiblePost?.authorName ?? "홍길동";
  const content = visiblePost?.contentHtml?.trim() || "설명";
  const attachments = visiblePost?.attachments;
  const canPinPost = user?.role === "ADMIN";
  const canManagePost =
    user?.role === "ADMIN" ||
    (typeof user?.id === "number" && visiblePost?.authorId === user.id) ||
    Boolean(
      visiblePost?.authorName &&
      (visiblePost.authorName === user?.name ||
        visiblePost.authorName === user?.nickname ||
        visiblePost.authorName === user?.email),
    );

  const updatePostMutation = useMutation({
    mutationFn: async () => {
      if (!hasChannelId) {
        throw new Error(`${config.title} 채널 정보를 찾지 못했습니다.`);
      }

      const title = editTitle.trim();
      const contentHtml = editContent.trim();
      const hasFileUpload = editFiles.length > 0;
      shouldShowUploadToastRef.current = hasFileUpload;
      setIsUploadingFiles(hasFileUpload);

      return writePost({
        mode: "update",
        postId,
        channelId,
        body: { title, contentHtml, allowComment: editAllowComment },
        files: editFiles,
        removedFileIds: removedAttachmentIds,
        isAuthor: typeof user?.id === "number" && visiblePost?.authorId === user.id,
        errorLabel: config.title,
        requireUploadedFileId: true,
        pinned: editIsPinned,
        pinChange:
          (editFiles.length > 0 || removedAttachmentIds.length > 0 || canPinPost) &&
          editIsPinned !== (visiblePost?.isPinned ?? false),
      });
    },
    onSuccess: async (updatedPost) => {
      if (shouldShowUploadToastRef.current) {
        toast.success("파일 업로드가 완료되었습니다.");
      }

      setIsUploadingFiles(false);
      setIsEditing(false);
      setEditFiles([]);
      setRemovedAttachmentIds([]);
      queryClient.setQueryData(postQueryKeys.boardDetail(channelId ?? 0, postId), updatedPost);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["posts"] }),
        hasChannelId
          ? queryClient.invalidateQueries({
              queryKey: postQueryKeys.boardDetail(channelId ?? 0, postId),
            })
          : Promise.resolve(),
      ]);
    },
    onError: () => {
      shouldShowUploadToastRef.current = false;
      setIsUploadingFiles(false);
    },
  });

  const stateMessage = !hasChannelId
    ? `${config.title} 채널 정보를 찾지 못했습니다.`
    : deletePostMutation.isPending
      ? `${config.title}를 삭제하는 중입니다.`
      : postQuery.isLoading
        ? `${config.title}를 불러오는 중입니다.`
        : postQuery.isError && !visiblePost && !isDeletingPost
          ? `${config.title}를 불러오지 못했습니다.`
          : deletePostMutation.isError
            ? `${config.title} 삭제에 실패했습니다.`
            : updatePostMutation.isError
              ? extractApiErrorMessage(
                  updatePostMutation.error,
                  `${config.title} 수정에 실패했습니다.`,
                )
              : "";
  const canSubmitEdit =
    isEditing &&
    hasChannelId &&
    canManagePost &&
    editTitle.trim().length > 0 &&
    editContent.trim().length > 0 &&
    !updatePostMutation.isPending;

  function startEditing() {
    if (!visiblePost) return;

    setEditTitle(visiblePost.title ?? "");
    setEditContent(visiblePost.contentHtml ?? "");
    setEditAllowComment(visiblePost.allowComment ?? true);
    setEditIsPinned(visiblePost.isPinned ?? false);
    setEditFiles([]);
    setEditableAttachments(visiblePost.attachments ?? []);
    setIsEditing(true);
  }

  function cancelEditing() {
    setIsEditing(false);
    setEditTitle("");
    setEditContent("");
    setEditAllowComment(true);
    setEditIsPinned(false);
    setEditFiles([]);
    shouldShowUploadToastRef.current = false;
    setIsUploadingFiles(false);
    setEditableAttachments(attachments ?? []);
    setRemovedAttachmentIds([]);
  }

  async function handleRemoveExistingAttachment(fileId: string) {
    // 서버 삭제는 저장 시점에 detachPostAttachment로 처리한다. 취소하면 그대로 남는다.
    setRemovedAttachmentIds((current) => [...current, fileId]);
    setEditableAttachments((current) => current.filter((file) => file.fileId !== fileId));
  }

  function handleRemoveSelectedFile(file: File) {
    setEditFiles((current) =>
      current.filter(
        (item) => !(item.name === file.name && item.lastModified === file.lastModified),
      ),
    );
  }

  function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canSubmitEdit) {
      updatePostMutation.mutate();
    }
  }

  return (
    <DocumentSection>
      <ActionToolbar>
        <ToolbarRight>
          {isEditing ? (
            <>
              {updatePostMutation.isPending && isUploadingFiles ? (
                <FileUploadProgressNotice />
              ) : null}
              <ArchiveActionButton
                type="submit"
                form={`${config.category}-detail-edit-form`}
                $tone="edit"
                disabled={!canSubmitEdit}
              >
                {updatePostMutation.isPending ? "수정 중" : "수정 완료"}
              </ArchiveActionButton>
              <ArchiveMutedButton type="button" onClick={cancelEditing}>
                취소
              </ArchiveMutedButton>
            </>
          ) : (
            <>
              {canManagePost ? (
                <>
                  <ArchiveActionButton
                    type="button"
                    $tone="danger"
                    disabled={!hasChannelId || deletePostMutation.isPending}
                    onClick={() => deletePostMutation.mutate()}
                  >
                    삭제
                  </ArchiveActionButton>
                  <ArchiveActionButton
                    type="button"
                    $tone="edit"
                    disabled={!visiblePost}
                    onClick={startEditing}
                  >
                    수정
                  </ArchiveActionButton>
                </>
              ) : null}
              <ActionLink href={config.listPath} $variant="muted">
                목록
              </ActionLink>
            </>
          )}
        </ToolbarRight>
      </ActionToolbar>

      {stateMessage ? <StateMessage>{stateMessage}</StateMessage> : null}

      <ContentStack
        as={isEditing ? "form" : "article"}
        id={isEditing ? `${config.category}-detail-edit-form` : undefined}
        onSubmit={isEditing ? handleEditSubmit : undefined}
      >
        <MetaBar>
          <span />
          <span>{date}</span>
        </MetaBar>

        <Label>제목</Label>
        {isEditing ? (
          <ArchiveInput
            name="title"
            value={editTitle}
            onChange={(event) => setEditTitle(event.target.value)}
          />
        ) : (
          <FieldBox>{title}</FieldBox>
        )}

        <Label>작성자</Label>
        {isEditing ? (
          <ArchiveInput name="author" value={author} readOnly />
        ) : (
          <FieldBox>{author}</FieldBox>
        )}

        {isEditing ? (
          <OptionRow>
            {canPinPost ? (
              <CheckboxLabel>
                <CheckboxInput
                  type="checkbox"
                  checked={editIsPinned}
                  onChange={(event) => setEditIsPinned(event.target.checked)}
                />
                <span>게시물 고정</span>
              </CheckboxLabel>
            ) : null}
            <CheckboxLabel>
              <CheckboxInput
                type="checkbox"
                checked={editAllowComment}
                onChange={(event) => setEditAllowComment(event.target.checked)}
              />
              <span>댓글 허용</span>
            </CheckboxLabel>
          </OptionRow>
        ) : null}

        <Label>설명</Label>
        {isEditing ? (
          <EditorBox>
            <ToastEditorField initialValue={editContent} onChange={setEditContent} />
          </EditorBox>
        ) : (
          <ViewerBox>
            <ToastViewerField value={content} />
          </ViewerBox>
        )}

        <Label>자료</Label>
        {isEditing ? (
          <AttachmentEditorPanel
            existingAttachments={editableAttachments.map((file, index) => ({
              id: file.fileId ?? `existing-${index}`,
              label: file.originalName ?? file.fileId ?? `자료 ${index + 1}`,
            }))}
            selectedFiles={editFiles}
            onSelectFiles={(files) => setEditFiles((current) => [...current, ...files])}
            onRemoveExisting={handleRemoveExistingAttachment}
            onRemoveSelected={handleRemoveSelectedFile}
            disabled={updatePostMutation.isPending}
          />
        ) : (
          <AttachmentDownloadList
            attachments={(attachments ?? []).map((file, index) => ({
              id: file.fileId ?? `${file.originalName}-${index}`,
              fileId: file.fileId,
              label: file.originalName ?? file.fileId ?? `자료 ${index + 1}`,
              href: file.downloadUrl ?? "#",
            }))}
          />
        )}

        {hasChannelId && visiblePost?.allowComment !== false ? (
          <PostComments
            channelId={channelId}
            postId={postId}
            authStatus={session.status}
            user={session.user}
          />
        ) : null}
      </ContentStack>
    </DocumentSection>
  );
}

const archiveActionStyle = css<{ $tone: "danger" | "edit" }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid ${({ $tone }) => ($tone === "danger" ? colors.notice : colors.point)};
  border-radius: ${radii.radius15};
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space20};
  color: ${({ $tone }) => ($tone === "danger" ? colors.notice : colors.point)};
  font-size: ${typography.fontSize14};
  font-weight: 600;
  line-height: ${typography.lineHeight130};
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    background-color: ${({ $tone }) => ($tone === "danger" ? colors.noticeSoft : colors.pointSoft)};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

const ArchiveActionButton = styled.button<{ $tone: "danger" | "edit" }>`
  ${archiveActionStyle}
`;

const ActionToolbar = styled(Toolbar)`
  justify-content: flex-end;
`;

const ArchiveMutedButton = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 3.9375rem;
  min-height: 2.6875rem;
  border: 1px solid ${colors.border};
  border-radius: ${radii.radius15};
  background-color: ${colors.background};
  padding: 0.8125rem ${spacing.space20};
  color: ${colors.text};
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    filter: brightness(0.97);
  }

  @media (min-width: 120rem) {
    min-width: 5.9375rem;
    min-height: 4rem;
    padding: ${spacing.space20} 1.875rem;
    font-size: ${typography.fontSize20};
  }
`;

const ArchiveInput = styled.input`
  width: 100%;
  min-height: 2.6875rem;
  border: 1px solid ${colors.muted};
  background-color: ${colors.white};
  padding: 0.8125rem ${spacing.space12};
  color: ${colors.text};
  font: inherit;
  font-size: ${typography.fontSize14};
  font-weight: 500;
  line-height: ${typography.lineHeight130};

  @media (min-width: 120rem) {
    min-height: 4rem;
    padding: ${spacing.space20};
    font-size: ${typography.fontSize20};
  }
`;

const EditorBox = styled.div`
  width: 100%;
  border: 1px solid ${colors.muted};
  background-color: ${colors.white};

  .toastui-editor-defaultUI {
    border: 0;
  }
`;
