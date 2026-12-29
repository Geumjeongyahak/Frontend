export type LessonStatus = "SCHEDULED" | "COMPLETED" | "CANCELED";

export interface LessonTeacherAttendanceResponseDto {
  isAttended?: boolean;
  isCheckedOut?: boolean;
  attendedAt?: string | null;
  checkedOutAt?: string | null;
}

export interface LessonRangeQueryParamsDto {
  from: string;
  to: string;
}

export interface LessonSummaryResponseDto {
  lessonId?: number;
  date?: string;
  period?: number;
  startTime?: string;
  endTime?: string;
  status?: LessonStatus | "CANCELLED";
  teacherName?: string;
  subjectName?: string;
  classroomId?: number;
  classroomName?: string;
  isExchanged?: boolean;
  isAbsent?: boolean;
  exchangedLessonDate?: string | null;
  teacherAttendance?: LessonTeacherAttendanceResponseDto | null;
}
