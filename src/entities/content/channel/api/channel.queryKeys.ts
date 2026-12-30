export const channelQueryKeys = {
  admin: {
    list: () => ["admin", "channels"] as const,
    detail: (channelId: number) => ["admin", "channels", "detail", channelId] as const,
  },
};
