import { describe, expect, it } from "vitest";
import {
  getPeriodSubject,
  getSubjectsForCell,
  type SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";
import { getCopySourceSubjectIds } from "@/components/admin/lesson-management/lessonScheduleCopy";

describe("timetable selection across a mid-month subject change", () => {
  it("uses the date for weekly cells and the latest monthly subject for display and copy", () => {
    const subjects: SubjectDetailResponseDto[] = [
      {
        id: 11,
        classroomId: 1,
        dayOfWeek: "MONDAY",
        period: 1,
        name: "국어",
        startAt: "2026-10-01",
        endAt: "2026-10-15",
      },
      {
        id: 12,
        classroomId: 1,
        dayOfWeek: "MONDAY",
        period: 1,
        name: "영어",
        startAt: "2026-10-16",
        endAt: "2026-10-31",
      },
      {
        id: 13,
        classroomId: 1,
        dayOfWeek: "MONDAY",
        period: 2,
        name: "수학",
        startAt: "2026-10-01",
        endAt: "2026-10-31",
      },
    ];
    const range = { from: "2026-10-01", to: "2026-10-31" };
    const cell = { classroomId: 1, dayOfWeek: "MONDAY" as const };

    const before = getSubjectsForCell(subjects, cell.classroomId, cell.dayOfWeek, "2026-10-12");
    const after = getSubjectsForCell(subjects, cell.classroomId, cell.dayOfWeek, "2026-10-19");
    expect(getPeriodSubject(before, 1)).toMatchObject({ id: 11, name: "국어" });
    expect(getPeriodSubject(after, 1)).toMatchObject({ id: 12, name: "영어" });

    const monthly = getSubjectsForCell(
      subjects,
      cell.classroomId,
      cell.dayOfWeek,
      range.from,
      range.to,
    );
    const displayed = [1, 2].map((period) => getPeriodSubject(monthly, period));
    expect(displayed).toMatchObject([
      { id: 12, name: "영어" },
      { id: 13, name: "수학" },
    ]);
    expect(getCopySourceSubjectIds(subjects, range, [cell])).toEqual(
      displayed.map((subject) => subject?.id),
    );
  });
});
