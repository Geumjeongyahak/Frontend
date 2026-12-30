import type { UserTeacherAssignmentResponseDto } from "../api/user.dto";

export function getAssignmentClassNames(assignments?: UserTeacherAssignmentResponseDto[]) {
  return Array.from(
    new Set(
      (assignments ?? [])
        .map((assignment) => assignment.classroomName?.trim() ?? "")
        .filter((name) => name.length > 0),
    ),
  );
}
