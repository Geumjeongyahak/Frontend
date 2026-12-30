import { subjectQueryKeys } from "@fsd/entities/learning/subject";
import { expect, it } from "vitest";

it("preserves administrator subject keys with and without a classroom", () => {
  expect(subjectQueryKeys.admin.subjects()).toEqual([
    "admin",
    "subjects",
    { classroomId: undefined },
  ]);
  expect(subjectQueryKeys.admin.subjects(0)).toEqual(["admin", "subjects", { classroomId: 0 }]);
  expect(subjectQueryKeys.admin.subjects(12)).toEqual(["admin", "subjects", { classroomId: 12 }]);
});
