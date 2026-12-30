export const departmentQueryKeys = {
  admin: {
    list: () => ["admin", "departments"] as const,
    detail: (departmentId: number) => ["admin", "departments", "detail", departmentId] as const,
  },
};
