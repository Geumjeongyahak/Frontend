import { describe, expect, it } from "vitest";
import { buildLessonJournals } from "./buildLessonJournals";

describe("buildLessonJournals", () => {
  it("matches periods before falling back to sorted positions", () => {
    const lessons = [
      { lessonId: 30, period: 3 },
      { lessonId: 20, period: 2 },
      { lessonId: 21, period: 2 },
    ];
    expect(buildLessonJournals(lessons, [" first ", " second ", " third "])).toEqual([
      { lessonId: 20, note: "first" },
      { lessonId: 20, note: "second" },
      { lessonId: 30, note: "third" },
    ]);
    expect(lessons.map((lesson) => lesson.lessonId)).toEqual([30, 20, 21]);
  });

  it("drops blank notes and missing IDs, including when periods are missing", () => {
    expect(
      buildLessonJournals(
        [{ lessonId: 8 }, { period: 2 }, { lessonId: 9, period: 3 }],
        [" kept ", "missing id", "  "],
      ),
    ).toEqual([{ lessonId: 8, note: "kept" }]);
    expect(buildLessonJournals(undefined, ["note"])).toEqual([]);
  });

  it("uses the first matching duplicate period", () => {
    expect(
      buildLessonJournals(
        [
          { lessonId: 1, period: 1 },
          { lessonId: 2, period: 1 },
        ],
        ["first", "second", "third"],
      ),
    ).toEqual([
      { lessonId: 1, note: "first" },
      { lessonId: 2, note: "second" },
    ]);
  });
});
