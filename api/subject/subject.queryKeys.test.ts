import { subjectQueryKeys } from "@fsd/entities/learning/subject";
import { expect, it } from "vitest";
import { queryKeys } from "../../lib/queryKeys";

it("preserves administrator subject keys with and without a classroom", () => {
  expect(queryKeys.admin.subjects).toBe(subjectQueryKeys.admin.subjects);
  expect(queryKeys.admin.subjects()).toEqual(["admin", "subjects", { classroomId: undefined }]);
  expect(queryKeys.admin.subjects(0)).toEqual(["admin", "subjects", { classroomId: 0 }]);
  expect(queryKeys.admin.subjects(12)).toEqual(["admin", "subjects", { classroomId: 12 }]);
});
