import { expect, it } from "vitest";
import { userQueryKeys } from "@fsd/entities/organization/user";
import { filterAssignableTeachers } from "@fsd/entities/organization/user";

it("keeps unclassified users and authorized teaching roles in response order", () => {
  const users = [
    {},
    { role: "GUEST" },
    { role: "VOLUNTEER" },
    { role: "ADMIN" },
    { role: "MANAGER" },
    { role: "" },
  ];
  expect(filterAssignableTeachers(users)).toEqual([users[0], users[2], users[3], users[4]]);
  expect(filterAssignableTeachers(undefined)).toEqual([]);
});

it("keeps user and assignment query identities distinct", () => {
  expect(userQueryKeys.admin.users()).toEqual(["admin", "users", { page: 0, size: 20 }]);
  expect(userQueryKeys.admin.users(1, 0)).toEqual(["admin", "users", { page: 1, size: 0 }]);
  expect(userQueryKeys.admin.activeAssignableTeachers()).toEqual([
    "admin",
    "users",
    "active-assignable-teachers",
  ]);
  expect(userQueryKeys.user.me()).toEqual(["users", "me"]);
});
