export const teacherApplicationQueryKeys = {
  my: () => ["teacher-applications", "me"] as const,
  availableSchedules: () => ["teacher-applications", "available-schedules"] as const,
  adminList: (params?: { keyword?: string; status?: string; page?: number; size?: number }) =>
    ["admin", "teacher-applications", "list", params ?? {}] as const,
  adminDetail: (applicationId: number) =>
    ["admin", "teacher-applications", "detail", applicationId] as const,
};
