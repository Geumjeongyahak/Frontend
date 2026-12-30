import { describe, expect, it } from "vitest";
import { buildAttendances } from "./buildAttendances";

describe("buildAttendances", () => {
  it("keeps order and duplicate IDs, skips nonnumeric IDs and defaults missing statuses", () => {
    expect(
      buildAttendances([
        { studentId: 0, status: "PRESENT" },
        { status: "LATE" },
        { studentId: 2 },
        { studentId: 0, status: "LATE" },
      ]),
    ).toEqual([
      { studentId: 0, status: "PRESENT" },
      { studentId: 2, status: "ABSENT" },
      { studentId: 0, status: "LATE" },
    ]);
    expect(buildAttendances(undefined)).toEqual([]);
  });

  it("applies edits by original position and preserves later statuses", () => {
    expect(
      buildAttendances(
        [
          { studentId: 1, status: "PRESENT" },
          { status: "PRESENT" },
          { studentId: 3, status: "LATE" },
          { studentId: 4, status: "LATE" },
          { studentId: 5 },
        ],
        ["LATE", "ABSENT", "ABSENT"],
      ),
    ).toEqual([
      { studentId: 1, status: "LATE" },
      { studentId: 3, status: "ABSENT" },
      { studentId: 4, status: "LATE" },
      { studentId: 5, status: "ABSENT" },
    ]);
  });
});
