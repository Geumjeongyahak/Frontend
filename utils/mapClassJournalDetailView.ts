import { orderDailyScheduleLessons } from "@fsd/features/learning/write-class-journal";
export {
  buildUpdateJournalBody,
  orderDailyScheduleLessons,
} from "@fsd/features/learning/write-class-journal";
import type { DailyScheduleDetailResponseDto } from "@/api/dailySchedule/dailySchedule.dto";
import { getDailyStudentAttendanceLabel } from "@/utils/dailyStudentAttendance";
import { formatPhone } from "@/utils/formatPhone";
import { formatUtcToKstShortDate } from "@/utils/formatUtcToKstShortDate";

const LESSON_PERIOD_COUNT = 3;
const ATTENDANCE_SLOT_COUNT = 10;

function trimTrailingClockSeconds(time?: string) {
  if (!time) return "";
  return time.endsWith(":00") ? time.slice(0, -3) : time;
}

function formatLessonsActivityTime(lessons: DailyScheduleDetailResponseDto["lessons"]) {
  if (!lessons?.length) return "";

  const sorted = [...lessons].sort((a, b) => (a.period ?? 0) - (b.period ?? 0));
  const start = trimTrailingClockSeconds(sorted[0]?.startTime);
  const end = trimTrailingClockSeconds(sorted[sorted.length - 1]?.endTime);

  if (start && end) return `${start} - ${end}`;
  return start || end || "";
}

export type ClassJournalDetailView = {
  createdAt: string;
  writer: string;
  birthPrefix: string;
  phone: string;
  className: string;
  activityDate: string;
  activityTime: string;
  lessons: string[];
  attendance: { name: string; status: string }[];
};

export function mapClassJournalDetailView(
  schedule: DailyScheduleDetailResponseDto,
): ClassJournalDetailView {
  const orderedLessons = orderDailyScheduleLessons(schedule.lessons);
  const students = schedule.studentAttendances ?? [];

  return {
    createdAt: formatUtcToKstShortDate(`${schedule.lessonDate}T00:00:00`),
    writer: schedule.teacherName ?? "",
    birthPrefix: schedule.residentRegistrationNumberPrefix ?? "",
    phone: schedule.teacherPhoneNumber ? formatPhone(schedule.teacherPhoneNumber) : "",
    className: schedule.classroomName ?? "",
    activityDate: formatUtcToKstShortDate(`${schedule.lessonDate}T00:00:00`),
    activityTime: formatLessonsActivityTime(schedule.lessons),
    lessons: Array.from(
      { length: LESSON_PERIOD_COUNT },
      (_, index) => orderedLessons[index]?.note ?? "",
    ),
    attendance: Array.from({ length: ATTENDANCE_SLOT_COUNT }, (_, index) => {
      const student = students[index];
      if (!student) return { name: "", status: "" };
      return {
        name: student.studentName ?? "",
        status: getDailyStudentAttendanceLabel(student.status),
      };
    }),
  };
}
