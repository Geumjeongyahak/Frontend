export const studentQueryKeys = {
  list: (params?: { name?: string; status?: string; classroomId?: number }) =>
    ["students", "list", params ?? {}] as const,
  contactClasses: () => ["students", "contact-classes"] as const,
};
