import { describe, expect, it } from "vitest";
import { hasWrittenClassJournal } from "./hasWrittenClassJournal";

describe("written class journal", () => {
  it("requires at least one non-whitespace lesson note", () => {
    expect(hasWrittenClassJournal()).toBe(false);
    expect(hasWrittenClassJournal(null)).toBe(false);
    const schedule = {
      dailyScheduleId: 1,
      lessonDate: "2026-06-30",
      classroomId: 1,
      classroomName: "벚꽃반",
      teacherId: 1,
      teacherName: "교원",
      activityStartTime: "19:20",
      activityEndTime: "21:40",
      status: "SCHEDULED" as const,
      lessonCount: 0,
    };
    expect(hasWrittenClassJournal(schedule)).toBe(false);
    expect(hasWrittenClassJournal({ ...schedule, lessons: [] })).toBe(false);
    expect(
      hasWrittenClassJournal({ ...schedule, lessons: [{}, { note: null }, { note: " \n " }] }),
    ).toBe(false);
    expect(
      hasWrittenClassJournal({ ...schedule, lessons: [{ note: " " }, { note: " 내용 " }] }),
    ).toBe(true);
  });
});
