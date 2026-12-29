export const lessonQueryKeys = {
  monthly: (from: string, to: string) => ["lessons", "monthly", { from, to }] as const,
  weekly: (from: string, to: string) => ["lessons", "weekly", { from, to }] as const,
  myWeekly: (from: string, to: string) => ["lessons", "me", "weekly", { from, to }] as const,
};
