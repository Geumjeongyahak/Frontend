import { expect, it } from "vitest";
import { queryKeys } from "@/lib/queryKeys";

it("keeps general and administrator classroom caches distinct", () => {
  expect(queryKeys.classrooms.list()).toEqual(["classrooms", "list"]);
  expect(queryKeys.admin.classrooms()).toEqual(["admin", "classrooms"]);
  expect(queryKeys.admin.classroomDetail(0)).toEqual(["admin", "classrooms", "detail", 0]);
});
