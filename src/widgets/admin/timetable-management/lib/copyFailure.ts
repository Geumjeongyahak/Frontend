import { isAxiosError } from "axios";
import type { CopySubjectFailureDto, SubjectDayOfWeek } from "@fsd/entities/learning/subject";
const DAY_LABELS: Record<SubjectDayOfWeek, string> = {
  MONDAY: "월요일",
  TUESDAY: "화요일",
  WEDNESDAY: "수요일",
  THURSDAY: "목요일",
  FRIDAY: "금요일",
  SATURDAY: "토요일",
  SUNDAY: "일요일",
};

export function extractCopyFailures(error: unknown): CopySubjectFailureDto[] {
  if (!isAxiosError(error) || error.response?.status !== 409) return [];
  const failures = (error.response.data as { failures?: unknown })?.failures;
  return Array.isArray(failures) ? (failures as CopySubjectFailureDto[]) : [];
}

export function formatCopyFailure(failure: CopySubjectFailureDto) {
  const where = [
    failure.classroomName,
    failure.dayOfWeek ? DAY_LABELS[failure.dayOfWeek] : undefined,
    failure.period ? `${failure.period}교시` : undefined,
    failure.subjectName,
  ]
    .filter(Boolean)
    .join(" ");
  return `${where} — ${failure.reason}`;
}
