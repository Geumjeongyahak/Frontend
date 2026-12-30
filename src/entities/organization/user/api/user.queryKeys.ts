export const userQueryKeys = {
  user: {
    me: () => ["users", "me"] as const,
  },
  admin: {
    users: (page = 0, size = 20) => ["admin", "users", { page, size }] as const,
    userDetail: (userId: number) => ["admin", "users", "detail", userId] as const,
    userPermissions: (userId: number) => ["admin", "users", "permissions", userId] as const,
    permissionRegistry: () => ["admin", "permission-registry"] as const,
    activeAssignableTeachers: () => ["admin", "users", "active-assignable-teachers"] as const,
  },
};
