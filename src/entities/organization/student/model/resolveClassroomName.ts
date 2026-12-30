import type { StudentListResponseDto } from "../api/student.dto";

export function resolveClassroomName(
  classroomId: number,
  students: StudentListResponseDto,
  detailClassroomName?: string,
) {
  if (detailClassroomName?.trim()) return detailClassroomName;

  const fromStudents = students
    .flatMap((student) => student.classrooms ?? [])
    .find((classroom) => classroom.id === classroomId)?.name;

  return fromStudents?.trim() ? fromStudents : "";
}
