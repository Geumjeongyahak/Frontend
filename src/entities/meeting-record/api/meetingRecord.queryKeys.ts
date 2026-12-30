export const meetingRecordQueryKeys = {
  list: (params: { page: number; size: number; keyword?: string; mineOnly?: boolean }) =>
    ["meeting-records", "list", params] as const,
  detail: (recordId: number) => ["meeting-records", "detail", recordId] as const,
};
