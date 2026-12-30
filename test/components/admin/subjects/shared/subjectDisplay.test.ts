import { describe, expect, it } from "vitest";
import {
  filterActiveSubjects,
  formatSubjectDateRange,
  formatSubjectTeacherName,
  SUBJECT_NO_TEACHER_LABEL,
} from "@/components/admin/subjects/shared/subjectDisplay";
import {
  filterActiveSubjects as publicFilterActiveSubjects,
  formatSubjectDateRange as publicFormatSubjectDateRange,
  formatSubjectTeacherName as publicFormatSubjectTeacherName,
  SUBJECT_NO_TEACHER_LABEL as publicNoTeacherLabel,
} from "@fsd/entities/learning/subject";

describe("subject display", () => {
  it("re-exports the same public rules through the legacy path", () => {
    expect(filterActiveSubjects).toBe(publicFilterActiveSubjects);
    expect(formatSubjectDateRange).toBe(publicFormatSubjectDateRange);
    expect(formatSubjectTeacherName).toBe(publicFormatSubjectTeacherName);
    expect(SUBJECT_NO_TEACHER_LABEL).toBe(publicNoTeacherLabel);
  });

  it("excludes only explicitly inactive subjects", () => {
    const subjects = [{ id: 1 }, { id: 2, isActive: false }, { id: 3, isActive: true }];
    expect(filterActiveSubjects(subjects)).toEqual([subjects[0], subjects[2]]);
    expect(subjects).toHaveLength(3);
  });

  it("trims teacher names and preserves the unassigned label", () => {
    expect(formatSubjectTeacherName("  김교원  ")).toBe("김교원");
    expect(formatSubjectTeacherName("  ")).toBe(SUBJECT_NO_TEACHER_LABEL);
    expect(formatSubjectTeacherName(null)).toBe("배정된 교사 없음");
    expect(formatSubjectTeacherName()).toBe("배정된 교사 없음");
  });

  it("preserves missing date placeholders", () => {
    expect(formatSubjectDateRange()).toBe("—");
    expect(formatSubjectDateRange("2026-10-01")).toBe("2026-10-01 ~ —");
    expect(formatSubjectDateRange(undefined, "2026-10-31")).toBe("— ~ 2026-10-31");
    expect(formatSubjectDateRange("2026-10-01", "2026-10-31")).toBe("2026-10-01 ~ 2026-10-31");
  });
});
