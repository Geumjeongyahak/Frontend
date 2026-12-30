import dayjs from "dayjs";
import type { ClassroomListItemDto, ClassroomType } from "@fsd/entities/organization/classroom";
import type { LessonSummaryResponseDto } from "@fsd/entities/learning/lesson";
import {
  formatSubjectTeacherName,
  type SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";
import { getDateForColumn, type WeeklyScheduleOverride } from "./weeklyScheduleState";

export function getClassroomId(classroom: ClassroomListItemDto) {
  return typeof classroom.id === "number" ? classroom.id : null;
}

export function isClassroomType(classroom: ClassroomListItemDto, type: "WEEKDAY" | "WEEKEND") {
  return classroom.type === type;
}

export function sortClassrooms(classrooms: ClassroomListItemDto[]) {
  return [...classrooms].sort((a, b) => {
    const aId = getClassroomId(a) ?? Number.MAX_SAFE_INTEGER;
    const bId = getClassroomId(b) ?? Number.MAX_SAFE_INTEGER;
    return aId - bId;
  });
}

export function formatClassroomTypeLabel(type?: ClassroomType) {
  if (type === "WEEKDAY") return "주중";
  if (type === "WEEKEND") return "주말";
  return "기타";
}

export function getTeacherName(
  subjects: SubjectDetailResponseDto[],
  override?: WeeklyScheduleOverride,
) {
  if (override?.teacherName?.trim()) return formatSubjectTeacherName(override.teacherName);

  const teacherName = subjects.find((subject) => subject.teacherName?.trim())?.teacherName;
  return teacherName ? formatSubjectTeacherName(teacherName) : "담당 교사 미배정";
}

export function hasAssignedTeacher(
  subjects: SubjectDetailResponseDto[],
  override?: WeeklyScheduleOverride,
) {
  return (
    Boolean(override?.teacherName?.trim()) ||
    subjects.some((subject) => subject.teacherName?.trim())
  );
}

export function formatSubjectName(
  subject?: SubjectDetailResponseDto,
  override?: WeeklyScheduleOverride,
) {
  if (override?.subjectName?.trim()) return override.subjectName;
  return subject?.name?.trim() || "미등록";
}

export function formatWeekNavigatorLabel(weekStartDate: string) {
  const start = dayjs(weekStartDate);
  const month = start.format("MM");
  const weekOfMonth = Math.ceil(start.date() / 7);
  return `${month}월 ${weekOfMonth}주차`;
}

export function formatHeaderDate(weekStartDate: string, isoWeekday: number) {
  return dayjs(getDateForColumn(weekStartDate, isoWeekday)).format("MM/DD");
}

export function getLessonTimeRange(
  subject: SubjectDetailResponseDto | undefined,
  lesson: LessonSummaryResponseDto | undefined,
) {
  const startTime = lesson?.startTime ?? subject?.startTime;
  const endTime = lesson?.endTime ?? subject?.endTime;
  if (!startTime || !endTime) return null;

  return {
    startTime: startTime.slice(0, 5),
    endTime: endTime.slice(0, 5),
  };
}

export function getLessonForCell(
  lessons: LessonSummaryResponseDto[],
  classroomId: number | null,
  date: string,
  period: number,
) {
  if (classroomId == null) return undefined;
  return lessons.find(
    (lesson) =>
      lesson.classroomId === classroomId && lesson.date === date && lesson.period === period,
  );
}
