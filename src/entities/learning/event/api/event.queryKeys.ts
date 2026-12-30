export const eventQueryKeys = {
  monthly: (from: string, to: string) => ["events", "monthly", { from, to }] as const,
  weekly: (from: string, to: string) => ["events", "weekly", { from, to }] as const,
};
