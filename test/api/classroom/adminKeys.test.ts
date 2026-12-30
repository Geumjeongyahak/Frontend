import { expect, it } from "vitest";
import { classroomQueryKeys } from "@fsd/entities/organization/classroom";

it("keeps general and administrator classroom caches distinct", () => {
  expect(classroomQueryKeys.list()).toEqual(["classrooms", "list"]);
  expect(classroomQueryKeys.admin.classrooms()).toEqual(["admin", "classrooms"]);
  expect(classroomQueryKeys.admin.classroomDetail(0)).toEqual(["admin", "classrooms", "detail", 0]);
});
