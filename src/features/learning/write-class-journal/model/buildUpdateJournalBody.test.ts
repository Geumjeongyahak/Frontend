import { describe, expect, it } from "vitest";
import { orderDailyScheduleLessons } from "@fsd/entities/learning/daily-schedule";
import { buildUpdateJournalBody } from "./buildUpdateJournalBody";
import type { DailyScheduleDetailResponseDto } from "@fsd/entities/learning/daily-schedule";

function schedule(
  overrides: Partial<DailyScheduleDetailResponseDto> = {},
): DailyScheduleDetailResponseDto {
  return {
    dailyScheduleId: 31,
    lessonDate: "2026-12-14",
    classroomId: 3,
    classroomName: "장미반",
    teacherId: 7,
    teacherName: "교원",
    activityStartTime: "19:00",
    activityEndTime: "21:00",
    status: "SCHEDULED",
    lessonCount: 3,
    ...overrides,
  };
}

describe("journal update body", () => {
  it("orders by period without mutating the original lessons and keeps missing periods in position", () => {
    const lessons = [{ lessonId: 9 }, { lessonId: 3, period: 3 }, { lessonId: 1, period: 1 }];
    const original = [...lessons];
    expect(orderDailyScheduleLessons(lessons)).toEqual([lessons[0], lessons[2], lessons[1]]);
    expect(lessons).toEqual(original);
    expect(orderDailyScheduleLessons()).toEqual([]);
  });

  it("uses the first three sorted positions, retaining blank notes and skipping missing IDs", () => {
    const body = buildUpdateJournalBody(
      schedule({
        lessons: [
          { lessonId: 14, period: 4 },
          { lessonId: 13, period: 3 },
          { period: 2 },
          { lessonId: 11, period: 1 },
        ],
      }),
      ["  first  ", "second", ""],
    );
    expect(body).toEqual({
      personalInfoConsent: true,
      residentRegistrationNumberPrefix: undefined,
      lessonJournals: [
        { lessonId: 11, note: "  first  " },
        { lessonId: 13, note: "" },
      ],
    });
  });

  it("preserves explicit consent and prefix, with empty notes for missing slots", () => {
    expect(
      buildUpdateJournalBody(
        schedule({
          personalInfoConsent: false,
          residentRegistrationNumberPrefix: "",
          lessons: [
            { lessonId: 22, period: 2 },
            { lessonId: 21, period: 1 },
          ],
        }),
        [],
      ),
    ).toEqual({
      personalInfoConsent: false,
      residentRegistrationNumberPrefix: "",
      lessonJournals: [
        { lessonId: 21, note: "" },
        { lessonId: 22, note: "" },
      ],
    });
  });
});
