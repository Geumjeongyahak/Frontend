"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createComment,
  deleteComment,
  getComments,
  updateComment,
  commentQueryKeys,
} from "@fsd/entities/content/post";
import type { CommentResponseDto } from "@fsd/entities/content/post";
import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";
import { formatUtcToKstShortDate } from "@fsd/shared/lib";
import { buildBoardCommentThread, canManageComment, getCommentBody } from "../lib/boardComments";
import {
  Section,
  HeaderRow,
  SectionTitle,
  SubmitButton,
  SecondaryButton,
  CommentTextarea,
  StateText,
  CommentList,
  CommentGroup,
  CommentItem,
  CommentMeta,
  ReplyMeta,
  ReplyMetaArrow,
  CommentAuthor,
  CommentDate,
  CommentBodyRow,
  ReplyBodyRow,
  EditWrap,
  CommentBody,
  ReplyMention,
  ActionRow,
  ManageActionGroup,
  ReplyActionButtonWrap,
  ReplyOnlyActionRow,
  ReplyComposerWrap,
  ReplyActionRow,
  TextActionButton,
  ActionGhostButton,
} from "./PostComments.styles";

export type PostCommentsProps = {
  authStatus: AuthSessionStatus;
  user: Pick<UserResponseDto, "id" | "role" | "name" | "nickname" | "email"> | null;
  channelId: number;
  postId: number;
};

export function PostComments({ channelId, postId, authStatus: status, user }: PostCommentsProps) {
  const queryClient = useQueryClient();
  const [commentDraft, setCommentDraft] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [openReplyCommentId, setOpenReplyCommentId] = useState<number | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const commentTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const replyTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const commentsQuery = useQuery({
    queryKey: commentQueryKeys.boardDetail(channelId, postId),
    queryFn: () => getComments({ channelId, postId }),
    retry: false,
  });

  const commentThread = useMemo(
    () => buildBoardCommentThread(commentsQuery.data ?? []),
    [commentsQuery.data],
  );

  const createCommentMutation = useMutation({
    mutationFn: ({ content, parentCommentId }: { content: string; parentCommentId?: number }) =>
      createComment({ channelId, postId }, { content, parentCommentId }),
    onSuccess: async (_, variables) => {
      if (typeof variables.parentCommentId === "number") {
        setReplyDraft("");
        setOpenReplyCommentId(null);
      } else {
        setCommentDraft("");
      }

      await queryClient.invalidateQueries({
        queryKey: commentQueryKeys.boardDetail(channelId, postId),
      });
    },
  });

  const updateCommentMutation = useMutation({
    mutationFn: ({ commentId, content }: { commentId: number; content: string }) =>
      updateComment({ channelId, postId, commentId }, { content }),
    onSuccess: async () => {
      setEditingCommentId(null);
      setEditDraft("");

      await queryClient.invalidateQueries({
        queryKey: commentQueryKeys.boardDetail(channelId, postId),
      });
    },
  });

  const deleteCommentMutation = useMutation({
    mutationFn: (commentId: number) => deleteComment({ channelId, postId, commentId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: commentQueryKeys.boardDetail(channelId, postId),
      });
    },
  });

  const isAuthenticated = status === "authenticated" && Boolean(user);
  const totalCommentCount = commentThread.reduce(
    (count, comment) => count + 1 + comment.replies.length,
    0,
  );
  const stateMessage =
    commentsQuery.isLoading && !commentsQuery.data
      ? "댓글을 불러오는 중입니다."
      : commentsQuery.isError
        ? "댓글을 불러오지 못했습니다."
        : createCommentMutation.isError
          ? "댓글 등록에 실패했습니다."
          : updateCommentMutation.isError
            ? "댓글 수정에 실패했습니다."
            : deleteCommentMutation.isError
              ? "댓글 삭제에 실패했습니다."
              : !isAuthenticated && status !== "loading"
                ? "로그인 후 댓글을 작성할 수 있습니다."
                : "";

  const submitComment = (parentCommentId?: number) => {
    const source = typeof parentCommentId === "number" ? replyDraft : commentDraft;
    const content = source.trim();

    if (!content || !isAuthenticated || createCommentMutation.isPending) {
      return;
    }

    createCommentMutation.mutate({ content, parentCommentId });
  };

  const startEdit = (comment: CommentResponseDto) => {
    setOpenReplyCommentId(null);
    setReplyDraft("");
    setEditingCommentId(comment.id ?? null);
    setEditDraft(comment.content?.trim() ?? "");
  };

  const submitEdit = (commentId?: number) => {
    const content = editDraft.trim();

    if (
      typeof commentId !== "number" ||
      !content ||
      !isAuthenticated ||
      updateCommentMutation.isPending
    ) {
      return;
    }

    updateCommentMutation.mutate({ commentId, content });
  };

  useEffect(() => {
    resizeTextarea(commentTextareaRef.current);
  }, [commentDraft]);

  useEffect(() => {
    resizeTextarea(replyTextareaRef.current);
  }, [replyDraft, openReplyCommentId]);

  useEffect(() => {
    resizeTextarea(editTextareaRef.current);
  }, [editDraft, editingCommentId]);

  return (
    <Section>
      <HeaderRow>
        <SectionTitle>{`댓글 (${totalCommentCount})`}</SectionTitle>
        <SubmitButton
          type="button"
          disabled={!isAuthenticated || !commentDraft.trim() || createCommentMutation.isPending}
          onClick={() => submitComment()}
        >
          작성 완료
        </SubmitButton>
      </HeaderRow>

      <CommentTextarea
        ref={commentTextareaRef}
        placeholder={isAuthenticated ? "내용" : "로그인 후 댓글을 작성할 수 있습니다."}
        value={commentDraft}
        disabled={!isAuthenticated || createCommentMutation.isPending}
        onChange={(event) => setCommentDraft(event.target.value)}
      />

      {stateMessage ? <StateText>{stateMessage}</StateText> : null}

      {commentThread.length === 0 && !commentsQuery.isLoading && !commentsQuery.isError ? (
        <StateText>아직 댓글이 없습니다.</StateText>
      ) : null}

      <CommentList>
        {commentThread.map((comment) => (
          <CommentGroup key={comment.id ?? `comment-${comment.createdAt}`}>
            <CommentItem>
              <CommentMeta>
                <CommentAuthor>{comment.authorName ?? "익명"}</CommentAuthor>
                <CommentDate>
                  {formatUtcToKstShortDate(comment.createdAt ?? comment.updatedAt)}
                </CommentDate>
              </CommentMeta>
              {editingCommentId === comment.id ? (
                <EditWrap>
                  <CommentTextarea
                    ref={editTextareaRef}
                    placeholder="내용"
                    value={editDraft}
                    disabled={updateCommentMutation.isPending}
                    onChange={(event) => setEditDraft(event.target.value)}
                  />
                  <ReplyActionRow>
                    <SecondaryButton
                      type="button"
                      onClick={() => {
                        setEditingCommentId(null);
                        setEditDraft("");
                      }}
                    >
                      취소
                    </SecondaryButton>
                    <SubmitButton
                      type="button"
                      disabled={!editDraft.trim() || updateCommentMutation.isPending}
                      onClick={() => submitEdit(comment.id)}
                    >
                      수정 완료
                    </SubmitButton>
                  </ReplyActionRow>
                </EditWrap>
              ) : (
                <CommentBodyRow>
                  <CommentBody>{getCommentBody(comment)}</CommentBody>
                </CommentBodyRow>
              )}
              {comment.status !== "DELETED" && editingCommentId !== comment.id ? (
                <ActionRow>
                  <ManageActionGroup>
                    {canManageComment(comment, user) ? (
                      <>
                        <TextActionButton
                          type="button"
                          $tone="muted"
                          onClick={() => startEdit(comment)}
                        >
                          수정
                        </TextActionButton>
                        <TextActionButton
                          type="button"
                          $tone="danger"
                          disabled={deleteCommentMutation.isPending}
                          onClick={() => {
                            if (typeof comment.id === "number") {
                              deleteCommentMutation.mutate(comment.id);
                            }
                          }}
                        >
                          삭제
                        </TextActionButton>
                      </>
                    ) : (
                      <>
                        <ActionGhostButton aria-hidden="true" tabIndex={-1}>
                          수정
                        </ActionGhostButton>
                        <ActionGhostButton aria-hidden="true" tabIndex={-1}>
                          삭제
                        </ActionGhostButton>
                      </>
                    )}
                  </ManageActionGroup>
                  <ReplyActionButtonWrap>
                    <TextActionButton
                      type="button"
                      disabled={!isAuthenticated}
                      onClick={() =>
                        setOpenReplyCommentId((current) =>
                          current === comment.id ? null : (comment.id ?? null),
                        )
                      }
                    >
                      댓글 추가
                    </TextActionButton>
                  </ReplyActionButtonWrap>
                </ActionRow>
              ) : null}
            </CommentItem>

            {openReplyCommentId === comment.id && comment.status !== "DELETED" ? (
              <ReplyComposerWrap>
                <CommentTextarea
                  ref={replyTextareaRef}
                  placeholder={isAuthenticated ? "내용" : "로그인 후 댓글을 작성할 수 있습니다."}
                  value={replyDraft}
                  disabled={!isAuthenticated || createCommentMutation.isPending}
                  onChange={(event) => setReplyDraft(event.target.value)}
                />
                <ReplyActionRow>
                  <SecondaryButton
                    type="button"
                    onClick={() => {
                      setOpenReplyCommentId(null);
                      setReplyDraft("");
                    }}
                  >
                    취소
                  </SecondaryButton>
                  <SubmitButton
                    type="button"
                    disabled={
                      !isAuthenticated || !replyDraft.trim() || createCommentMutation.isPending
                    }
                    onClick={() => {
                      if (typeof comment.id === "number") {
                        submitComment(comment.id);
                      }
                    }}
                  >
                    작성 완료
                  </SubmitButton>
                </ReplyActionRow>
              </ReplyComposerWrap>
            ) : null}

            {comment.replies.map((reply) => (
              <CommentItem key={reply.id ?? `reply-${reply.createdAt}`}>
                <ReplyMeta>
                  <ReplyMetaArrow aria-hidden="true" stroke={1.8} />
                  <CommentAuthor>{reply.authorName ?? "익명"}</CommentAuthor>
                  <CommentDate>
                    {formatUtcToKstShortDate(reply.createdAt ?? reply.updatedAt)}
                  </CommentDate>
                </ReplyMeta>
                {editingCommentId === reply.id ? (
                  <EditWrap $isReply>
                    <CommentTextarea
                      ref={editTextareaRef}
                      placeholder="내용"
                      value={editDraft}
                      disabled={updateCommentMutation.isPending}
                      onChange={(event) => setEditDraft(event.target.value)}
                    />
                    <ReplyActionRow>
                      <SecondaryButton
                        type="button"
                        onClick={() => {
                          setEditingCommentId(null);
                          setEditDraft("");
                        }}
                      >
                        취소
                      </SecondaryButton>
                      <SubmitButton
                        type="button"
                        disabled={!editDraft.trim() || updateCommentMutation.isPending}
                        onClick={() => submitEdit(reply.id)}
                      >
                        수정 완료
                      </SubmitButton>
                    </ReplyActionRow>
                  </EditWrap>
                ) : (
                  <ReplyBodyRow>
                    <CommentBody>
                      {reply.status === "DELETED" ? (
                        "삭제된 댓글입니다."
                      ) : (
                        <>
                          <ReplyMention>@{comment.authorName ?? "익명"}</ReplyMention>{" "}
                          {reply.content?.trim() || "내용이 없습니다."}
                        </>
                      )}
                    </CommentBody>
                  </ReplyBodyRow>
                )}
                {reply.status !== "DELETED" && editingCommentId !== reply.id ? (
                  <ReplyOnlyActionRow>
                    {canManageComment(reply, user) ? (
                      <>
                        <TextActionButton
                          type="button"
                          $tone="muted"
                          onClick={() => startEdit(reply)}
                        >
                          수정
                        </TextActionButton>
                        <TextActionButton
                          type="button"
                          $tone="danger"
                          disabled={deleteCommentMutation.isPending}
                          onClick={() => {
                            if (typeof reply.id === "number") {
                              deleteCommentMutation.mutate(reply.id);
                            }
                          }}
                        >
                          삭제
                        </TextActionButton>
                      </>
                    ) : (
                      <>
                        <ActionGhostButton aria-hidden="true" tabIndex={-1}>
                          수정
                        </ActionGhostButton>
                        <ActionGhostButton aria-hidden="true" tabIndex={-1}>
                          삭제
                        </ActionGhostButton>
                      </>
                    )}
                  </ReplyOnlyActionRow>
                ) : null}
              </CommentItem>
            ))}
          </CommentGroup>
        ))}
      </CommentList>
    </Section>
  );
}

function resizeTextarea(element: HTMLTextAreaElement | null) {
  if (!element) return;
  element.style.height = "0px";
  element.style.height = `${element.scrollHeight}px`;
}
