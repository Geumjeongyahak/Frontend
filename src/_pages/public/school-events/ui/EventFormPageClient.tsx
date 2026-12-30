"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import styled from "styled-components";
import { getChannels } from "@fsd/entities/content/channel";
import { getPost } from "@fsd/entities/content/post";
import { writePost } from "@fsd/features/content/write-post";
import type { PostAttachmentInfoDto } from "@fsd/entities/content/post";
import { ToastEditorField } from "@fsd/shared/ui/rich-text";
import { AttachmentEditorPanel } from "@fsd/shared/ui/attachment-field";
import { FileUploadProgressNotice } from "@fsd/shared/ui";
import EventDocumentLayout from "./EventDocumentLayout";
import { EVENT_CHANNEL_TYPE, findEventChannel } from "@fsd/entities/content/channel";
import { canManageEventPost, extractFirstImageUrl } from "@fsd/entities/content/post";
import {
  ActionButton,
  DocumentSection,
  Form,
  Input,
  Label,
  PageTitle,
  StateMessage,
  Toolbar,
} from "@fsd/shared/ui/board-document";
import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { postQueryKeys } from "@fsd/entities/content/post";
import { layout, spacing } from "@fsd/shared/config";

export type EventFormPageClientProps = {
  session: { user: UserResponseDto | null; status: AuthSessionStatus };
  editPostId?: number;
  editChannelId?: number;
};

export default function EventFormPageClient({
  session,
  editPostId,
  editChannelId,
}: EventFormPageClientProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status, user } = session;
  const isEditMode = typeof editPostId === "number" && typeof editChannelId === "number";
  const [title, setTitle] = useState<string | undefined>(undefined);
  const [contentHtml, setContentHtml] = useState<string | undefined>(undefined);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<string[]>([]);
  const [editableAttachments, setEditableAttachments] = useState<PostAttachmentInfoDto[] | null>(
    null,
  );
  const shouldShowUploadToastRef = useRef(false);

  const channelsQuery = useQuery({
    queryKey: ["info", "events", "channels"],
    queryFn: () => getChannels({ channelType: EVENT_CHANNEL_TYPE, isActive: true }),
    retry: false,
  });
  const postDetailQuery = useQuery({
    queryKey: postQueryKeys.boardDetail(editChannelId ?? 0, editPostId ?? 0),
    queryFn: () => getPost({ channelId: editChannelId ?? 0, postId: editPostId ?? 0 }),
    enabled: isEditMode,
    retry: false,
  });

  const eventChannel = useMemo(() => findEventChannel(channelsQuery.data), [channelsQuery.data]);
  const currentUserName = user?.name ?? user?.nickname ?? user?.email ?? "";
  const visibleTitle = title ?? postDetailQuery.data?.title ?? "";
  const visibleAuthor = postDetailQuery.data?.authorName ?? currentUserName;
  const visibleContentHtml = contentHtml ?? postDetailQuery.data?.contentHtml ?? "";
  const existingAttachments = postDetailQuery.data?.attachments ?? [];
  const visibleExistingAttachments = editableAttachments ?? existingAttachments;
  const isEditorReady = !isEditMode || Boolean(postDetailQuery.data);
  const canManagePost = !isEditMode
    ? status === "authenticated"
    : canManageEventPost(user, postDetailQuery.data);

  const { mutate, isPending, isError, error } = useMutation({
    mutationFn: async () => {
      const channelId = isEditMode ? editChannelId : eventChannel?.id;

      if (!channelId) {
        throw new Error("행사 정보를 등록할 채널을 찾을 수 없습니다.");
      }

      if (!canManagePost) {
        throw new Error("행사 정보를 저장할 권한이 없습니다.");
      }

      const thumbnailUrl = extractFirstImageUrl(visibleContentHtml);
      const title = visibleTitle.trim();
      const contentHtml = visibleContentHtml.trim();
      const hasFileUpload = selectedFiles.length > 0;
      shouldShowUploadToastRef.current = hasFileUpload;
      return writePost({
        channelId,
        body: { title, contentHtml, allowComment: true, thumbnailUrl: thumbnailUrl || undefined },
        files: selectedFiles,
        removedFileIds: removedAttachmentIds,
        isAuthor: typeof user?.id === "number" && postDetailQuery.data?.authorId === user.id,
        errorLabel: "행사 정보",
        ...(isEditMode ? { mode: "update", postId: editPostId } : { mode: "create" }),
      });
    },
    onSuccess: async (post) => {
      if (shouldShowUploadToastRef.current) {
        toast.success("파일 업로드가 완료되었습니다.");
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["info", "events"] }),
        queryClient.invalidateQueries({ queryKey: ["posts"] }),
        typeof post.channelId === "number" && typeof post.id === "number"
          ? queryClient.invalidateQueries({
              queryKey: postQueryKeys.boardDetail(post.channelId, post.id),
            })
          : Promise.resolve(),
      ]);

      router.push(
        typeof post.id === "number" && typeof post.channelId === "number"
          ? `/info/events/${post.id}?channelId=${post.channelId}`
          : "/info/events",
      );
    },
    onError: () => {
      shouldShowUploadToastRef.current = false;
    },
  });

  const canSubmit =
    status === "authenticated" &&
    visibleTitle.trim().length > 0 &&
    visibleContentHtml.trim().length > 0 &&
    Boolean(isEditMode ? editChannelId : eventChannel?.id) &&
    canManagePost &&
    !isPending;

  async function handleRemoveExistingAttachment(fileId: string) {
    const currentAttachments = visibleExistingAttachments;
    // 서버 삭제는 저장 시점에 detachPostAttachment로 처리한다.
    setRemovedAttachmentIds((current) => [...current, fileId]);
    setEditableAttachments(currentAttachments.filter((file) => file.fileId !== fileId));
  }

  function handleRemoveSelectedFile(file: File) {
    setSelectedFiles((current) =>
      current.filter(
        (item) => !(item.name === file.name && item.lastModified === file.lastModified),
      ),
    );
  }

  return (
    <EventDocumentLayout>
      <DocumentSection>
        <Toolbar>
          <PageTitle>{isEditMode ? "행사 정보 수정" : "행사 정보 작성"}</PageTitle>
          <ToolbarActions>
            {isPending && selectedFiles.length > 0 ? <FileUploadProgressNotice /> : null}
            <ActionButton type="submit" form="event-form" disabled={!canSubmit}>
              {isEditMode ? "수정 완료" : "작성 완료"}
            </ActionButton>
          </ToolbarActions>
        </Toolbar>

        <Form
          id="event-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) mutate();
          }}
        >
          <Label as="label" htmlFor="event-title">
            제목
          </Label>
          <Input
            id="event-title"
            name="title"
            placeholder="제목"
            value={visibleTitle}
            onChange={(event) => setTitle(event.target.value)}
          />

          <Label as="label" htmlFor="event-author">
            작성자
          </Label>
          <Input id="event-author" name="author" value={visibleAuthor} readOnly />

          <Label as="label" htmlFor="event-content">
            내용
          </Label>
          {isEditorReady ? (
            <ToastEditorField
              key={isEditMode ? `${editChannelId}-${editPostId}` : "new-event-post"}
              initialValue={visibleContentHtml}
              onChange={setContentHtml}
            />
          ) : (
            <StateMessage>행사 정보를 불러오는 중입니다.</StateMessage>
          )}

          <Label>자료</Label>
          <AttachmentEditorPanel
            existingAttachments={visibleExistingAttachments.map((file, index) => ({
              id: file.fileId ?? `existing-${index}`,
              label: file.originalName ?? file.fileId ?? `자료 ${index + 1}`,
            }))}
            selectedFiles={selectedFiles}
            onSelectFiles={(files) => setSelectedFiles((current) => [...current, ...files])}
            onRemoveExisting={handleRemoveExistingAttachment}
            onRemoveSelected={handleRemoveSelectedFile}
            disabled={isPending}
          />

          {status === "unauthenticated" ? (
            <StateMessage>로그인 후 행사 정보를 작성할 수 있습니다.</StateMessage>
          ) : null}
          {channelsQuery.isError ? (
            <StateMessage>행사 정보 채널을 불러오지 못했습니다.</StateMessage>
          ) : null}
          {postDetailQuery.isError ? (
            <StateMessage>수정할 행사 정보를 불러오지 못했습니다.</StateMessage>
          ) : null}
          {!canManagePost && status === "authenticated" ? (
            <StateMessage>이 행사 정보를 수정할 권한이 없습니다.</StateMessage>
          ) : null}
          {isError ? (
            <StateMessage>
              {extractApiErrorMessage(
                error,
                isEditMode ? "행사 정보 수정에 실패했습니다." : "행사 정보 작성에 실패했습니다.",
              )}
            </StateMessage>
          ) : null}
        </Form>
      </DocumentSection>
    </EventDocumentLayout>
  );
}

const ToolbarActions = styled.div`
  display: flex;
  align-items: center;
  gap: ${spacing.space20};

  @media (max-width: ${layout.breakpointMobile}) {
    width: 100%;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
`;
