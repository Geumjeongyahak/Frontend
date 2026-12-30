export const commentQueryKeys = {
  boardDetail: (channelId: number, postId: number) =>
    ["comments", "board", "detail", { channelId, postId }] as const,
};
