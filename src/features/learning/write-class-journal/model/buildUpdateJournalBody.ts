import type {
  DailyScheduleDetailResponseDto,
  DailyScheduleLessonResponseDto,
  UpdateDailyScheduleJournalRequestDto,
} from "@fsd/entities/learning/daily-schedule";

const LESSON_PERIOD_COUNT = 3;

export function orderDailyScheduleLessons(lessons?: DailyScheduleLessonResponseDto[]) {
  return [...(lessons ?? [])]
    .map((lesson, index) => ({ lesson, index }))
    .sort((a, b) => {
      const periodA = a.lesson.period;
      const periodB = b.lesson.period;
      if (typeof periodA === "number" && typeof periodB === "number") return periodA - periodB;
      return a.index - b.index;
    })
    .map(({ lesson }) => lesson);
}

export function buildUpdateJournalBody(
  schedule: DailyScheduleDetailResponseDto,
  notes: string[],
): UpdateDailyScheduleJournalRequestDto {
  const orderedLessons = orderDailyScheduleLessons(schedule.lessons);

  return {
    personalInfoConsent: schedule.personalInfoConsent ?? true,
    residentRegistrationNumberPrefix: schedule.residentRegistrationNumberPrefix ?? undefined,
    lessonJournals: Array.from({ length: LESSON_PERIOD_COUNT }, (_, index) => {
      const lessonId = orderedLessons[index]?.lessonId;
      if (typeof lessonId !== "number") return null;
      return { lessonId, note: notes[index] ?? "" };
    }).filter((entry): entry is { lessonId: number; note: string } => entry !== null),
  };
}
