export const postQueryKeys = {
  noticeTop12: () => ["posts", "notice", "top12"] as const,
  eventChannels: () => ["posts", "event", "channels"] as const,
  eventHomePhotos: (channelId?: number) => ["posts", "event", "homePhotos", channelId] as const,
  boardList: (filters: {
    page: number;
    channelType: string;
    boardScope: string;
    searchKeyword?: string;
    mineOnly?: boolean;
    author?: string;
    refreshNonce?: number;
  }) => ["posts", "board", filters] as const,
  boardDetail: (channelId: number, postId: number) =>
    ["posts", "board", "detail", { channelId, postId }] as const,
  admin: {
    list: (page = 0, size = 20) => ["admin", "posts", { page, size }] as const,
    detail: (channelId: number, postId: number) =>
      ["admin", "posts", "detail", { channelId, postId }] as const,
  },
};
