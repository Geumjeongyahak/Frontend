import type { LessonStatus, LessonSummaryResponseDto } from "@fsd/entities/learning/lesson";

export type {
  LessonStatus,
  LessonTeacherAttendanceResponseDto,
  LessonRangeQueryParamsDto,
  LessonSummaryResponseDto,
} from "@fsd/entities/learning/lesson";

export interface CreateLessonRequestDto {
  subjectId: number;
  teacherId: number;
  date: string;
  startTime: string;
  endTime: string;
  period: number;
}

export interface UpdateLessonRequestDto {
  subjectId?: number;
  teacherId?: number;
  date?: string;
  startTime?: string;
  endTime?: string;
  period?: number;
}

export interface UpdateLessonStatusRequestDto {
  status: LessonStatus;
}

export type LessonListItemDto = LessonSummaryResponseDto;

export interface LessonDetailResponseDto {
  lessonId?: number;
  dailyScheduleId?: number | null;
  date?: string;
  period?: number;
  startTime?: string;
  endTime?: string;
  status?: LessonStatus;
  teacherName?: string;
  subjectName?: string;
  classroomId?: number;
  classroomName?: string;
  note?: string | null;
}

export interface LessonPathParamsDto {
  lessonId: number;
}
