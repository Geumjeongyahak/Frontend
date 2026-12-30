import "./setup";

import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import {
  addUserPermission,
  assignUserClassroom,
  createUser,
  deleteUser,
  getAssignablePermissions,
  getUserPermissions,
  releaseUserClassroom,
  releaseUserDepartment,
  removeUserPermission,
  updateUser,
} from "@fsd/entities/organization/user";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const base = API_BASE_URL + "/api/v1";
const user = {
  email: "synthetic@example.invalid",
  password: "test-password",
  name: "가상교원",
  birthDate: "1990-01-01",
  role: "VOLUNTEER",
  departmentId: 2,
  classroomId: 3,
};

const operations = [
  { method: "POST", path: "/users", body: user, call: () => createUser(user) },
  {
    method: "PATCH",
    path: "/users/7",
    body: { role: "GUEST", departmentId: null },
    call: () => updateUser({ userId: 7 }, { role: "GUEST", departmentId: null }),
  },
  { method: "DELETE", path: "/users/7", body: undefined, call: () => deleteUser({ userId: 7 }) },
  {
    method: "PUT",
    path: "/users/7/classroom",
    body: { classroomId: 3 },
    call: () => assignUserClassroom({ userId: 7 }, { classroomId: 3 }),
  },
  {
    method: "DELETE",
    path: "/users/7/classroom",
    body: undefined,
    call: () => releaseUserClassroom({ userId: 7 }),
  },
  {
    method: "DELETE",
    path: "/users/7/department",
    body: undefined,
    call: () => releaseUserDepartment({ userId: 7 }),
  },
  {
    method: "POST",
    path: "/users/7/permissions",
    body: { permissionCode: "user:manage:*" },
    call: () => addUserPermission({ userId: 7 }, { permissionCode: "user:manage:*" }),
  },
  {
    method: "DELETE",
    path: "/users/7/permissions",
    body: { permissionCode: "user:manage:*" },
    call: () => removeUserPermission({ userId: 7 }, { permissionCode: "user:manage:*" }),
  },
  {
    method: "GET",
    path: "/users/7/permissions",
    body: undefined,
    call: () => getUserPermissions({ userId: 7 }),
  },
  { method: "GET", path: "/permission-registry", body: undefined, call: getAssignablePermissions },
];

it.each(operations)(
  "$method $path 인증·본문 및 실패 전파",
  async ({ method, path, body, call }) => {
    setAccessToken(VALID_ACCESS_TOKEN);
    const seen: unknown[] = [];
    let fail = false;
    server.use(
      http.all(base + path, async ({ request }) => {
        seen.push([
          request.method,
          request.headers.get("authorization"),
          request.body ? await request.json() : undefined,
        ]);
        return fail
          ? HttpResponse.json({ message: "권한 없음" }, { status: 403 })
          : HttpResponse.json({ id: 7 });
      }),
    );
    await call();
    fail = true;
    await expect(call()).rejects.toMatchObject({ response: { status: 403 } });
    expect(seen).toEqual(
      Array.from({ length: 2 }, () => [method, "Bearer " + VALID_ACCESS_TOKEN, body]),
    );
  },
);
