import type { SubjectDayOfWeek, SubjectDetailResponseDto } from "../api/subject.dto";

export function getSubjectsForCell(
  subjects: SubjectDetailResponseDto[],
  classroomId: number | null,
  dayOfWeek: SubjectDayOfWeek,
  date?: string,
  endDate = date,
) {
  if (classroomId == null) return [];

  // 같은 교시가 여러 개면 가장 늦게 시작한 과목이 앞에 온다 (getPeriodSubject가 첫 항목을 고른다)
  return subjects
    .filter((subject) => {
      if (subject.classroomId !== classroomId || subject.dayOfWeek !== dayOfWeek) {
        return false;
      }

      if (endDate && subject.startAt && subject.startAt > endDate) {
        return false;
      }

      if (date && subject.endAt && subject.endAt < date) {
        return false;
      }

      return true;
    })
    .sort(
      (a, b) =>
        (a.period ?? 0) - (b.period ?? 0) || (b.startAt ?? "").localeCompare(a.startAt ?? ""),
    );
}

export function getPeriodSubject(subjects: SubjectDetailResponseDto[], period: number) {
  return subjects.find((subject) => subject.period === period);
}
