import type { SubjectDetailResponseDto } from "../api/subject.dto";

export const SUBJECT_NO_TEACHER_LABEL = "배정된 교사 없음";

export function formatSubjectTeacherName(teacherName?: string | null) {
  const trimmed = teacherName?.trim();
  return trimmed ? trimmed : SUBJECT_NO_TEACHER_LABEL;
}

export function formatSubjectDateRange(startAt?: string, endAt?: string) {
  if (!startAt && !endAt) return "—";
  return `${startAt ?? "—"} ~ ${endAt ?? "—"}`;
}

export function filterActiveSubjects(subjects: SubjectDetailResponseDto[]) {
  return subjects.filter((subject) => subject.isActive !== false);
}
