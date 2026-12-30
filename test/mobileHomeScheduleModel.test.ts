import { describe, expect, it } from "vitest";
import {
  formatTimeLabel,
  getJsDayValue,
  sortByStartTime,
  toAllScheduleItems,
  toMyLessonCardItems,
} from "@/pwa/pages/mobile-home/utils";
import type { LessonSummaryResponseDto } from "@fsd/entities/learning/lesson";

const lessons: LessonSummaryResponseDto[] = [
  {
    lessonId: 1,
    date: "2026-06-29",
    classroomName: " 장미반 ",
    period: 2,
    startTime: "20:00:00",
    endTime: "20:40:00",
    status: "CANCELED",
  },
  {
    lessonId: 2,
    date: "2026-06-29",
    classroomName: "장미반",
    period: 1,
    startTime: "19:00:00",
    endTime: "19:40:00",
    isAbsent: true,
  },
];

describe("mobile home schedule model", () => {
  it("orders periods and marks a fully cancelled group in both views", () => {
    const [mine] = toMyLessonCardItems(lessons);
    const [all] = toAllScheduleItems(lessons);
    expect(mine).toMatchObject({
      title: "결강",
      classroomName: "장미반",
      dayValue: 1,
      timeLabel: "19:00 ~ 20:40",
      isCancelled: true,
      periods: [
        { period: 1, status: "CANCELLED" },
        { period: 2, status: "CANCELED" },
      ],
    });
    expect(all).toMatchObject({
      title: "장미반",
      kind: "lesson",
      isCancelled: true,
      periods: mine.periods,
    });
  });

  it("keeps mixed groups active and groups different dates separately", () => {
    const mixed = [
      ...lessons,
      { date: "2026-06-29", classroomName: "장미반", status: "SCHEDULED" as const },
      { date: "2026-06-30" },
    ];
    expect(toMyLessonCardItems(mixed)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: "장미반 수업", isCancelled: false }),
        expect.objectContaining({ classroomName: "미정 반", isCancelled: false }),
      ]),
    );
    expect(toAllScheduleItems(mixed)).toHaveLength(2);
  });

  it("preserves time fallbacks, weekday numbering and non-mutating sort", () => {
    expect(getJsDayValue("2026-06-29")).toBe(1);
    expect(formatTimeLabel(undefined, undefined)).toBe("-");
    expect(formatTimeLabel(undefined, "20:40:00")).toBe("20:40");
    const items = [{}, { timeLabel: "19:00" }, { timeLabel: "09:00" }];
    expect(sortByStartTime(items)).toEqual([items[2], items[1], items[0]]);
    expect(items[0]).toEqual({});
  });
});
