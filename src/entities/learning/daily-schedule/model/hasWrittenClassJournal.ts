import type { DailyScheduleDetailResponseDto } from "../api/dailySchedule.dto";

export function hasWrittenClassJournal(schedule?: DailyScheduleDetailResponseDto | null) {
  return Boolean(schedule?.lessons?.some((lesson) => Boolean(lesson.note?.trim())));
}
