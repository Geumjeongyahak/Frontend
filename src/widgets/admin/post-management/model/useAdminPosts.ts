"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  archiveDocumentConfigs,
  resolveArchiveChannel,
  resolveArchiveChannelByName,
  type ChannelListItemDto,
} from "@fsd/entities/content/channel";
import type { ClassroomListItemDto } from "@fsd/entities/organization/classroom";
import type { DepartmentListItemDto } from "@fsd/entities/organization/department";
import {
  createPost,
  deletePost,
  getPost,
  getPosts,
  pinPost,
  updatePost,
  postQueryKeys,
  type PostStatus,
} from "@fsd/entities/content/post";
import { extractApiErrorMessage } from "@fsd/shared/api";
export type PostEditState = {
  title: string;
  status: PostStatus;
  allowComment: boolean;
  isPinned: boolean;
  thumbnailUrl: string;
  contentHtml: string;
};

export type PostCreateState = {
  channelScope: "" | "NOTICE" | "CLASSROOM" | "DEPARTMENT" | "CUSTOM";
  channelTargetId: string;
  channelId: string;
  title: string;
  status: PostStatus;
  allowComment: boolean;
  isPinned: boolean;
  thumbnailUrl: string;
  contentHtml: string;
};

export const ADMIN_POSTS_PER_PAGE = 11;
const emptyPostEdit: PostEditState = {
  title: "",
  status: "PUBLISHED",
  allowComment: true,
  isPinned: false,
  thumbnailUrl: "",
  contentHtml: "",
};

const emptyPostCreate: PostCreateState = {
  channelScope: "",
  channelTargetId: "",
  channelId: "",
  title: "",
  status: "PUBLISHED",
  allowComment: true,
  isPinned: false,
  thumbnailUrl: "",
  contentHtml: "",
};
type AdminPostCategoryFilter = "all" | "board" | "handover" | "exam" | "forms" | "event";
const ADMIN_COMPOSITE_POST_FETCH_SIZE = 100;
function toNumber(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}
export function mapPostToEditState(post: {
  title?: string;
  status?: PostStatus;
  allowComment?: boolean;
  isPinned?: boolean;
  thumbnailUrl?: string | null;
  contentHtml?: string;
}): PostEditState {
  return {
    title: post.title ?? "",
    status: post.status ?? "PUBLISHED",
    allowComment: post.allowComment ?? true,
    isPinned: post.isPinned ?? false,
    thumbnailUrl: post.thumbnailUrl ?? "",
    contentHtml: post.contentHtml ?? "",
  };
}
type Options = {
  hasAdminAccess: boolean;
  channels?: ChannelListItemDto[];
  classrooms?: ClassroomListItemDto[];
  departments?: DepartmentListItemDto[];
  notifySuccess: (message: string) => void;
  notifyError: (message: string) => void;
};
export function useAdminPosts({
  hasAdminAccess,
  channels,
  classrooms,
  departments,
  notifySuccess,
  notifyError,
}: Options) {
  const queryClient = useQueryClient();
  const [selectedPost, setSelectedPost] = useState<{ channelId: number; postId: number } | null>(
    null,
  );
  const [postTitleSearch, setPostTitleSearch] = useState("");
  const [postPage, setPostPage] = useState(1);
  const [postCategoryFilter, setPostCategoryFilter] = useState<AdminPostCategoryFilter>("all");
  const [postChannelTypeFilter, setPostChannelTypeFilter] = useState("all");
  const [postScopeFilter, setPostScopeFilter] = useState("all");
  const [postEdit, setPostEdit] = useState<PostEditState>(emptyPostEdit);
  const [isPostEditing, setIsPostEditing] = useState(false);
  const [isPostCreateModalOpen, setIsPostCreateModalOpen] = useState(false);
  const [postCreate, setPostCreate] = useState<PostCreateState>(emptyPostCreate);
  const eventChannel = channels?.find(
    (channel) => channel.channelType === "EVENT" && typeof channel.id === "number",
  );
  const examChannel = resolveArchiveChannel(channels, archiveDocumentConfigs.exam);
  const formsChannel = resolveArchiveChannel(channels, archiveDocumentConfigs.forms);
  const handoverConfig = archiveDocumentConfigs.handover;
  const handoverScopeLabel =
    postChannelTypeFilter === "CLASSROOM"
      ? classrooms?.find((classroom) => String(classroom.id) === postScopeFilter)?.name
      : postChannelTypeFilter === "DEPARTMENT"
        ? departments?.find((department) => String(department.id) === postScopeFilter)?.name
        : undefined;
  const handoverScopedChannel =
    handoverScopeLabel && postScopeFilter !== "all"
      ? resolveArchiveChannelByName(channels, `${handoverScopeLabel} ${handoverConfig.title}`)
      : undefined;
  const postsQueryChannelType =
    postCategoryFilter === "board"
      ? postChannelTypeFilter === "all"
        ? undefined
        : postChannelTypeFilter
      : postCategoryFilter === "event"
        ? "EVENT"
        : undefined;
  const postsQueryChannelId =
    postCategoryFilter === "exam"
      ? examChannel?.id
      : postCategoryFilter === "forms"
        ? formsChannel?.id
        : postCategoryFilter === "event"
          ? eventChannel?.id
          : postCategoryFilter === "handover" && handoverScopedChannel?.id
            ? handoverScopedChannel.id
            : undefined;
  const postsQueryClassroomId =
    postCategoryFilter === "board" &&
    postChannelTypeFilter === "CLASSROOM" &&
    postScopeFilter !== "all"
      ? (toNumber(postScopeFilter) ?? undefined)
      : undefined;
  const postsQueryDepartmentId =
    postCategoryFilter === "board" &&
    postChannelTypeFilter === "DEPARTMENT" &&
    postScopeFilter !== "all"
      ? (toNumber(postScopeFilter) ?? undefined)
      : undefined;
  const useClientPostFiltering =
    (postCategoryFilter === "board" && postChannelTypeFilter === "all") ||
    (postCategoryFilter === "handover" &&
      (!postChannelTypeFilter || postChannelTypeFilter === "all" || postScopeFilter === "all"));
  const postsQueryPage = useClientPostFiltering ? 0 : postPage - 1;
  const postsQuerySize = useClientPostFiltering
    ? ADMIN_COMPOSITE_POST_FETCH_SIZE
    : ADMIN_POSTS_PER_PAGE;
  const postsQuery = useQuery({
    queryKey: [
      "admin",
      "posts",
      {
        page: postsQueryPage,
        size: postsQuerySize,
        title: postTitleSearch || undefined,
        category: postCategoryFilter,
        channelType: postsQueryChannelType,
        channelId: postsQueryChannelId,
        scope: postScopeFilter,
        clientFiltered: useClientPostFiltering,
      },
    ],
    queryFn: () =>
      getPosts({
        page: postsQueryPage,
        size: postsQuerySize,
        title: postTitleSearch || undefined,
        channelType: postsQueryChannelType,
        channelId: postsQueryChannelId,
        classroomId: postsQueryClassroomId,
        departmentId: postsQueryDepartmentId,
      }),
    enabled: hasAdminAccess,
    placeholderData: (previousData) => previousData,
  });
  const postDetailQuery = useQuery({
    queryKey: selectedPost
      ? postQueryKeys.admin.detail(selectedPost.channelId, selectedPost.postId)
      : ["admin", "posts", "detail", "none"],
    queryFn: () => getPost(selectedPost ?? { channelId: 0, postId: 0 }),
    enabled: hasAdminAccess && selectedPost !== null,
  });
  const posts = postsQuery.data?.content ?? [];
  function selectPost(item: (typeof posts)[number]) {
    if (!item.id || !item.channelId) {
      return;
    }

    setSelectedPost({ channelId: item.channelId, postId: item.id });
    setIsPostEditing(false);

    if (selectedPost?.channelId !== item.channelId || selectedPost.postId !== item.id) {
      setPostEdit(mapPostToEditState(item));
    }
  }

  function closePostDetail() {
    setSelectedPost(null);
    setIsPostEditing(false);
    setPostEdit(emptyPostEdit);
  }
  const createPostMutation = useMutation({
    mutationFn: () =>
      createPost(
        { channelId: toNumber(postCreate.channelId) ?? 0 },
        {
          title: postCreate.title.trim(),
          contentHtml: postCreate.contentHtml,
          status: postCreate.status,
          allowComment: postCreate.allowComment,
          isPinned: postCreate.isPinned,
          thumbnailUrl: postCreate.thumbnailUrl || undefined,
        },
      ),
    onSuccess: () => {
      notifySuccess("게시글을 작성했습니다.");
      setIsPostCreateModalOpen(false);
      setPostCreate(emptyPostCreate);
      queryClient.invalidateQueries({ queryKey: ["admin", "posts"] });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "게시글 작성에 실패했습니다.")),
  });

  const updatePostMutation = useMutation({
    mutationFn: async () => {
      const pathParams = selectedPost ?? { channelId: 0, postId: 0 };
      const updatedPost = await updatePost(pathParams, {
        title: postEdit.title,
        status: postEdit.status,
        allowComment: postEdit.allowComment,
        thumbnailUrl: postEdit.thumbnailUrl || undefined,
        contentHtml: postEdit.contentHtml,
      });
      const currentPinned = postDetailQuery.data?.isPinned ?? false;

      if (postEdit.isPinned !== currentPinned) {
        return pinPost(pathParams, { isPinned: postEdit.isPinned });
      }

      return updatedPost;
    },
    onSuccess: (updatedPost) => {
      notifySuccess("게시글을 수정했습니다.");
      setIsPostEditing(false);
      queryClient.invalidateQueries({ queryKey: ["admin", "posts"] });
      if (selectedPost) {
        queryClient.setQueryData(
          postQueryKeys.admin.detail(selectedPost.channelId, selectedPost.postId),
          updatedPost,
        );
        queryClient.invalidateQueries({
          queryKey: postQueryKeys.admin.detail(selectedPost.channelId, selectedPost.postId),
        });
      }
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "게시글 수정에 실패했습니다.")),
  });
  const deletePostMutation = useMutation({
    mutationFn: () => deletePost(selectedPost ?? { channelId: 0, postId: 0 }),
    onSuccess: () => {
      notifySuccess("게시글을 삭제했습니다.");
      setSelectedPost(null);
      setIsPostEditing(false);
      setPostEdit(emptyPostEdit);
      queryClient.invalidateQueries({ queryKey: ["admin", "posts"] });
    },
    onError: (error) => notifyError(extractApiErrorMessage(error, "게시글 삭제에 실패했습니다.")),
  });
  const pinPostMutation = useMutation({
    mutationFn: (isPinned: boolean) =>
      pinPost(selectedPost ?? { channelId: 0, postId: 0 }, { isPinned }),
    onSuccess: () => {
      notifySuccess("게시글 고정 상태를 변경했습니다.");
      queryClient.invalidateQueries({ queryKey: ["admin", "posts"] });
      if (selectedPost) {
        queryClient.invalidateQueries({
          queryKey: postQueryKeys.admin.detail(selectedPost.channelId, selectedPost.postId),
        });
      }
    },
    onError: (error) =>
      notifyError(extractApiErrorMessage(error, "게시글 고정 변경에 실패했습니다.")),
  });
  return {
    posts,
    selectedPost,
    postTitleSearch,
    postCategoryFilter,
    postChannelTypeFilter,
    postScopeFilter,
    postCreate,
    postEdit,
    isPostEditing,
    isPostCreateModalOpen,
    useClientPostFiltering,
    postsQuery,
    currentPage: postPage,
    totalPages: Math.max(1, postsQuery.data?.totalPages ?? 1),
    postDetailQuery,
    createPostMutation,
    updatePostMutation,
    pinPostMutation,
    deletePostMutation,
    setPostTitleSearch,
    setPostCategoryFilter,
    setPostChannelTypeFilter,
    setPostScopeFilter,
    setPostCreate,
    setPostEdit,
    setIsPostEditing,
    setIsPostCreateModalOpen,
    onPageChange: setPostPage,
    selectPost,
    closePostDetail,
  };
}
