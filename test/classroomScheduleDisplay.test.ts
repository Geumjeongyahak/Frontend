import { describe, expect, it } from "vitest";
import {
  getClassroomId,
  isClassroomType,
  sortClassrooms,
  formatClassroomTypeLabel,
} from "@fsd/entities/organization/classroom";

describe("classroom schedule display", () => {
  it("keeps numeric IDs and treats missing IDs as null", () => {
    expect(getClassroomId({ id: 0 })).toBe(0);
    expect(getClassroomId({})).toBeNull();
  });

  it("sorts by ID without changing the input and preserves equal ID order", () => {
    const classrooms = [
      { name: "missing first" },
      { id: 2, name: "first" },
      { id: 1 },
      { id: 2, name: "second" },
      { name: "missing second" },
    ];
    const original = [...classrooms];
    expect(sortClassrooms(classrooms)).toEqual([
      classrooms[2],
      classrooms[1],
      classrooms[3],
      classrooms[0],
      classrooms[4],
    ]);
    expect(classrooms).toEqual(original);
  });

  it("matches types exactly and labels unknown or missing types as other", () => {
    expect(isClassroomType({ type: "WEEKDAY" }, "WEEKDAY")).toBe(true);
    expect(isClassroomType({ type: "WEEKEND" }, "WEEKDAY")).toBe(false);
    expect(isClassroomType({}, "WEEKEND")).toBe(false);
    expect(formatClassroomTypeLabel("WEEKDAY")).toBe("주중");
    expect(formatClassroomTypeLabel("WEEKEND")).toBe("주말");
    expect(formatClassroomTypeLabel("OTHER")).toBe("기타");
    expect(formatClassroomTypeLabel()).toBe("기타");
  });
});
