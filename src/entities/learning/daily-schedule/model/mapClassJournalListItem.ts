import type { DailyScheduleSummaryResponseDto } from "../api/dailySchedule.dto";
import { orderDailyScheduleLessons } from "./orderDailyScheduleLessons";
import { formatUtcToKstShortDate } from "@fsd/shared/lib";

const LESSON_PERIOD_LABELS = ["1교시", "2교시", "3교시"] as const;

export type ClassJournalListItem = {
  id: number;
  className: string;
  teacher: string;
  date: string;
  lessons: { period: string; content: string }[];
};

export function mapClassJournalListItem(
  schedule: DailyScheduleSummaryResponseDto,
): ClassJournalListItem {
  const orderedLessons = orderDailyScheduleLessons(schedule.lessons);

  const subjectLabel = orderedLessons
    .map((lesson) => lesson.subjectName)
    .filter((name): name is string => Boolean(name))
    .join("/");

  return {
    id: schedule.dailyScheduleId,
    className: subjectLabel ? `${schedule.classroomName} ${subjectLabel}` : schedule.classroomName,
    teacher: schedule.teacherName,
    date: formatUtcToKstShortDate(`${schedule.lessonDate}T00:00:00`),
    lessons: LESSON_PERIOD_LABELS.map((period, index) => ({
      period,
      content: orderedLessons[index]?.note ?? "",
    })),
  };
}
