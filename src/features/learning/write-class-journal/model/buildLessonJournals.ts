import type {
  DailyScheduleLessonResponseDto,
  LessonJournalRequestDto,
} from "@fsd/entities/learning/daily-schedule";
import { orderDailyScheduleLessons } from "@fsd/entities/learning/daily-schedule";

const LESSON_PERIODS = [1, 2, 3] as const;

export function buildLessonJournals(
  lessons: Array<Pick<DailyScheduleLessonResponseDto, "lessonId" | "period">> | undefined,
  notes: string[],
): LessonJournalRequestDto[] {
  const orderedLessons = orderDailyScheduleLessons(lessons);
  return LESSON_PERIODS.flatMap((period, index) => {
    const note = notes[index]?.trim() ?? "";
    const lesson = orderedLessons.find((item) => item.period === period) ?? orderedLessons[index];
    const lessonId = lesson?.lessonId;
    if (typeof lessonId !== "number" || !note) return [];
    return [{ lessonId, note }];
  });
}
