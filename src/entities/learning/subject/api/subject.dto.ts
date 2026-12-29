export type SubjectDayOfWeek =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

export interface SubjectDetailResponseDto {
  id?: number;
  classroomId?: number;
  classroomName?: string;
  teacherId?: number | null;
  teacherName?: string | null;
  name?: string;
  startAt?: string;
  endAt?: string;
  times?: number;
  dayOfWeek?: SubjectDayOfWeek;
  startTime?: string;
  endTime?: string;
  period?: number;
  teacherAssignedAt?: string | null;
  description?: string;
  isActive?: boolean;
}
