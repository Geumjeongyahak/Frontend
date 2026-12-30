"use client";

import type { Dispatch, SetStateAction } from "react";
import type { PostStatus } from "@fsd/entities/content/post";
import {
  ButtonRow,
  CheckLabel,
  EditorField,
  EditorFieldTitle,
  FormGrid,
  Label,
  SectionTitle,
  SmallButton,
  TextInput,
} from "@fsd/shared/ui/admin-controls";
import { ToastEditorField } from "@fsd/shared/ui/rich-text";
import type { PostCreateState } from "../model/useAdminPosts";
import {
  ModalBackdrop,
  PostCreateModalDialog,
  ModalHeader,
  PostSelect,
  PostActionButton,
} from "./AdminPostsStyles";

type ChannelOption = { targetId: string; channelId: string; label: string };

type Props = {
  isOpen: boolean;
  postCreate: PostCreateState;
  setPostCreate: Dispatch<SetStateAction<PostCreateState>>;
  noticeChannelId: number | "";
  classroomChannelOptions: ChannelOption[];
  departmentChannelOptions: ChannelOption[];
  createPostMutation: { isPending: boolean; mutate: () => void };
  closeCreateModal: () => void;
};

export function AdminPostCreateDialog({
  isOpen,
  postCreate,
  setPostCreate,
  noticeChannelId,
  classroomChannelOptions,
  departmentChannelOptions,
  createPostMutation,
  closeCreateModal,
}: Props) {
  return (
    <>
      {isOpen ? (
        <ModalBackdrop onMouseDown={closeCreateModal}>
          <PostCreateModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="post-create-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <SectionTitle id="post-create-modal-title">게시글 작성</SectionTitle>
              <SmallButton
                type="button"
                disabled={createPostMutation.isPending}
                onClick={closeCreateModal}
              >
                닫기
              </SmallButton>
            </ModalHeader>

            <FormGrid
              onSubmit={(event) => {
                event.preventDefault();
                createPostMutation.mutate();
              }}
            >
              <Label>
                채널 구분
                <PostSelect
                  value={postCreate.channelScope}
                  onChange={(event) =>
                    setPostCreate((current) => {
                      const channelScope = event.target.value as PostCreateState["channelScope"];

                      return {
                        ...current,
                        channelScope,
                        channelTargetId: "",
                        channelId: channelScope === "NOTICE" ? String(noticeChannelId) : "",
                      };
                    })
                  }
                >
                  <option value="">채널 선택</option>
                  <option value="NOTICE">공지</option>
                  <option value="CLASSROOM">반별</option>
                  <option value="DEPARTMENT">부서별</option>
                </PostSelect>
              </Label>

              {postCreate.channelScope === "CLASSROOM" ? (
                <Label>
                  반/부서 선택
                  <PostSelect
                    value={postCreate.channelTargetId}
                    onChange={(event) => {
                      const selectedOption = classroomChannelOptions.find(
                        (option) => option.targetId === event.target.value,
                      );

                      setPostCreate((current) => ({
                        ...current,
                        channelTargetId: event.target.value,
                        channelId: selectedOption?.channelId ?? "",
                      }));
                    }}
                  >
                    <option value="">반 선택</option>
                    {classroomChannelOptions.map((option) => (
                      <option key={option.targetId} value={option.targetId}>
                        {option.label}
                      </option>
                    ))}
                  </PostSelect>
                </Label>
              ) : null}

              {postCreate.channelScope === "DEPARTMENT" ? (
                <Label>
                  반/부서 선택
                  <PostSelect
                    value={postCreate.channelTargetId}
                    onChange={(event) => {
                      const selectedOption = departmentChannelOptions.find(
                        (option) => option.targetId === event.target.value,
                      );

                      setPostCreate((current) => ({
                        ...current,
                        channelTargetId: event.target.value,
                        channelId: selectedOption?.channelId ?? "",
                      }));
                    }}
                  >
                    <option value="">부서 선택</option>
                    {departmentChannelOptions.map((option) => (
                      <option key={option.targetId} value={option.targetId}>
                        {option.label}
                      </option>
                    ))}
                  </PostSelect>
                </Label>
              ) : null}

              <Label>
                제목
                <TextInput
                  value={postCreate.title}
                  onChange={(event) =>
                    setPostCreate((current) => ({
                      ...current,
                      title: event.target.value,
                    }))
                  }
                  required
                />
              </Label>

              <Label>
                상태
                <PostSelect
                  value={postCreate.status}
                  onChange={(event) =>
                    setPostCreate((current) => ({
                      ...current,
                      status: event.target.value as PostStatus,
                    }))
                  }
                >
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="DRAFT">DRAFT</option>
                </PostSelect>
              </Label>

              <Label>
                썸네일 URL
                <TextInput
                  value={postCreate.thumbnailUrl}
                  onChange={(event) =>
                    setPostCreate((current) => ({
                      ...current,
                      thumbnailUrl: event.target.value,
                    }))
                  }
                />
              </Label>

              <CheckLabel>
                <input
                  type="checkbox"
                  checked={postCreate.allowComment}
                  onChange={(event) =>
                    setPostCreate((current) => ({
                      ...current,
                      allowComment: event.target.checked,
                    }))
                  }
                />
                댓글 허용
              </CheckLabel>

              <CheckLabel>
                <input
                  type="checkbox"
                  checked={postCreate.isPinned}
                  onChange={(event) =>
                    setPostCreate((current) => ({
                      ...current,
                      isPinned: event.target.checked,
                    }))
                  }
                />
                상단 고정
              </CheckLabel>

              <EditorField>
                <EditorFieldTitle>본문</EditorFieldTitle>
                <ToastEditorField
                  initialValue={postCreate.contentHtml}
                  onChange={(contentHtml) =>
                    setPostCreate((current) => ({
                      ...current,
                      contentHtml,
                    }))
                  }
                />
              </EditorField>

              <ButtonRow>
                <PostActionButton
                  type="submit"
                  disabled={createPostMutation.isPending || !postCreate.channelId}
                >
                  게시글 작성
                </PostActionButton>
                <SmallButton
                  type="button"
                  disabled={createPostMutation.isPending}
                  onClick={closeCreateModal}
                >
                  취소
                </SmallButton>
              </ButtonRow>
            </FormGrid>
          </PostCreateModalDialog>
        </ModalBackdrop>
      ) : null}
    </>
  );
}
