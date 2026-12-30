import type { DailyScheduleLessonResponseDto } from "../api/dailySchedule.dto";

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
