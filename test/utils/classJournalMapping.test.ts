import { describe, expect, it } from "vitest";
import type { DailyScheduleDetailResponseDto } from "@/api/dailySchedule/dailySchedule.dto";
import { mapClassJournalListItem } from "@fsd/entities/learning/daily-schedule";
import { mapClassJournalDetailView } from "@fsd/_pages/staff/class-journal";
import { buildClassJournalHref } from "@fsd/_pages/staff/class-journal";

function schedule(
  overrides: Partial<DailyScheduleDetailResponseDto> = {},
): DailyScheduleDetailResponseDto {
  return {
    dailyScheduleId: 31,
    lessonDate: "2026-06-08",
    classroomId: 3,
    classroomName: "장미반",
    teacherId: 7,
    teacherName: "교원",
    activityStartTime: "19:00:00",
    activityEndTime: "21:00:00",
    status: "SCHEDULED",
    lessonCount: 3,
    ...overrides,
  };
}

describe("class journal display mapping", () => {
  it("keeps duplicate periods stable and labels the first three sorted positions", () => {
    const lessons = [
      { period: 4, subjectName: "넷", note: "넷 내용" },
      { period: 2, subjectName: "둘 A", note: "A 내용" },
      { period: 2, subjectName: "둘 B", note: null },
      { period: 5, subjectName: "다섯", note: "다섯 내용" },
    ];
    const input = schedule({ lessons });
    const list = mapClassJournalListItem(input);
    const detail = mapClassJournalDetailView(input);
    expect(list).toEqual({
      id: 31,
      className: "장미반 둘 A/둘 B/넷/다섯",
      teacher: "교원",
      date: "26.06.08",
      lessons: [
        { period: "1교시", content: "A 내용" },
        { period: "2교시", content: "" },
        { period: "3교시", content: "넷 내용" },
      ],
    });
    expect(detail.lessons).toEqual(["A 내용", "", "넷 내용"]);
    expect(lessons.map((lesson) => lesson.period)).toEqual([4, 2, 2, 5]);
  });

  it("keeps missing periods in input order and tolerates missing notes and subjects", () => {
    const input = schedule({
      lessons: [{ note: "번호 없음" }, { period: 1, note: null, subjectName: "" }],
    });
    expect(mapClassJournalListItem(input)).toMatchObject({
      className: "장미반",
      lessons: [
        { period: "1교시", content: "번호 없음" },
        { period: "2교시", content: "" },
        { period: "3교시", content: "" },
      ],
    });
    expect(mapClassJournalDetailView(input).lessons).toEqual(["번호 없음", "", ""]);
  });

  it("provides empty slots and formats detail-only phone and attendance fields", () => {
    const input = schedule({
      teacherPhoneNumber: "01012345678",
      residentRegistrationNumberPrefix: null,
      studentAttendances: [
        { studentName: "학생 A", status: "LATE" },
        { studentName: "학생 B", status: "ABSENT" },
        {},
      ],
    });
    expect(mapClassJournalListItem(input).lessons).toEqual([
      { period: "1교시", content: "" },
      { period: "2교시", content: "" },
      { period: "3교시", content: "" },
    ]);
    const detail = mapClassJournalDetailView(input);
    expect(detail).toMatchObject({
      createdAt: "26.06.08",
      activityDate: "26.06.08",
      activityTime: "",
      birthPrefix: "",
      phone: "010-1234-5678",
    });
    expect(detail.attendance).toHaveLength(10);
    expect(detail.attendance.slice(0, 4)).toEqual([
      { name: "학생 A", status: "지각" },
      { name: "학생 B", status: "결석" },
      { name: "", status: "" },
      { name: "", status: "" },
    ]);
  });

  it("formats activity time using the detail time ordering and keeps only ten attendance slots", () => {
    const input = schedule({
      lessons: [
        { period: 2, startTime: "20:00:00", endTime: "21:00:00" },
        { startTime: "18:00:00", endTime: "19:00:00" },
        { period: 1, startTime: "19:00:00", endTime: "20:00:00" },
      ],
      studentAttendances: Array.from({ length: 11 }, (_, index) => ({
        studentName: "학생 " + index,
        status: "PRESENT",
      })),
    });
    const detail = mapClassJournalDetailView(input);
    expect(detail.activityTime).toBe("18:00 - 21:00");
    expect(detail.attendance).toHaveLength(10);
    expect(detail.attendance[9]).toEqual({ name: "학생 9", status: "출석" });
  });
});

describe("class journal list URL", () => {
  it("omits default parameters and trims and encodes search terms", () => {
    expect(buildClassJournalHref(1, "  ", false)).toBe("/staff/class-management/class-journal");
    const href = buildClassJournalHref(3, "  한글 & / # +  ", true);
    expect(href).toContain("%26+%2F+%23+%2B");
    const url = new URL(href, "https://example.test");
    expect(url.pathname).toBe("/staff/class-management/class-journal");
    expect([...url.searchParams]).toEqual([
      ["page", "3"],
      ["keyword", "한글 & / # +"],
      ["mine", "1"],
    ]);
    expect(buildClassJournalHref(0, "", true)).toBe("/staff/class-management/class-journal?mine=1");
  });
});
