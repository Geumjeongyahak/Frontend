export const classroomQueryKeys = {
  list: () => ["classrooms", "list"] as const,
  admin: {
    classrooms: () => ["admin", "classrooms"] as const,
    classroomDetail: (classroomId: number) =>
      ["admin", "classrooms", "detail", classroomId] as const,
  },
};
