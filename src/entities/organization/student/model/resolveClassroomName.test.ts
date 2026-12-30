import { describe, expect, it } from "vitest";
import { resolveClassroomName } from "./resolveClassroomName";

describe("resolveClassroomName", () => {
  const students = [
    {
      id: 1,
      classrooms: [
        { id: 3, name: "  학생반  " },
        { id: 4, name: "  " },
      ],
    },
    {
      id: 2,
      classrooms: [
        { id: 3, name: "다른 이름" },
        { id: 4, name: "나중 이름" },
      ],
    },
    { id: 3 },
  ];

  it("prefers the detail name without trimming its returned value", () => {
    expect(resolveClassroomName(3, students, "  상세반  ")).toBe("  상세반  ");
  });

  it("falls back to the first matching student name and preserves its whitespace", () => {
    expect(resolveClassroomName(3, students, "  ")).toBe("  학생반  ");
    expect(resolveClassroomName(3, students)).toBe("  학생반  ");
  });

  it("returns empty for a blank first match or a missing classroom", () => {
    expect(resolveClassroomName(4, students)).toBe("");
    expect(resolveClassroomName(9, students)).toBe("");
    expect(resolveClassroomName(3, [])).toBe("");
  });
});
