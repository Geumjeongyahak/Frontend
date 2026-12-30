import { describe, expect, it } from "vitest";
import { studentQueryKeys } from "./student.queryKeys";

describe("student query keys", () => {
  it("keeps the empty list key for omitted and undefined filters", () => {
    expect(studentQueryKeys.list()).toEqual(["students", "list", {}]);
    expect(studentQueryKeys.list(undefined)).toEqual(["students", "list", {}]);
    expect(studentQueryKeys.list({})).toEqual(["students", "list", {}]);
  });

  it("preserves filters including unknown status and explicit undefined fields", () => {
    const filters = { name: "학생", status: "CUSTOM", classroomId: 3 };
    expect(studentQueryKeys.list(filters)).toEqual(["students", "list", filters]);
    const key = studentQueryKeys.list({ name: undefined, classroomId: 0 });
    expect(key).toEqual(["students", "list", { name: undefined, classroomId: 0 }]);
    expect(Object.hasOwn(key[2], "name")).toBe(true);
  });

  it("keeps contact classes separate from the list key", () => {
    expect(studentQueryKeys.contactClasses()).toEqual(["students", "contact-classes"]);
  });
});
