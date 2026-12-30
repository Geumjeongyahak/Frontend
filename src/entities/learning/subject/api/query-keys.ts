export const subjectQueryKeys = {
  admin: {
    subjects: (classroomId?: number) => ["admin", "subjects", { classroomId }] as const,
  },
};
