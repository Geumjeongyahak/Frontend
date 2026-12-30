import "./setup";

import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import {
  addDepartmentPermission,
  removeDepartmentPermission,
} from "@fsd/entities/organization/department";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const url = API_BASE_URL + "/api/v1/departments/2";

it("부서 권한은 역할별로 중복을 제거하고 지정 역할만 삭제한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const calls: unknown[] = [];
  server.use(
    http.get(url, ({ request }) => {
      calls.push([request.method, request.headers.get("authorization")]);
      return HttpResponse.json({
        permissions: [
          { permissionCode: "user:manage:*", source: "MANAGER" },
          { code: "user:manage:*", source: "MEMBER" },
          { permissionCode: "user:manage:*", source: "MEMBER" },
          { permissionCode: "other:read:*", source: "MANUAL" },
          { source: "MEMBER" },
        ],
      });
    }),
    http.put(url, async ({ request }) => {
      calls.push([request.method, request.headers.get("authorization"), await request.json()]);
      return HttpResponse.json({ id: 2 });
    }),
  );
  await addDepartmentPermission(
    { id: 2 },
    { permissionCode: "user:manage:*", roleType: "MANAGER" },
  );
  await removeDepartmentPermission(
    { id: 2 },
    { permissionCode: "user:manage:*", roleType: "MEMBER" },
  );
  const auth = "Bearer " + VALID_ACCESS_TOKEN;
  expect(calls).toEqual([
    ["GET", auth],
    [
      "PUT",
      auth,
      {
        permissions: [
          { permissionCode: "user:manage:*", roleType: "MANAGER" },
          { permissionCode: "user:manage:*", roleType: "MEMBER" },
          { permissionCode: "other:read:*" },
        ],
      },
    ],
    ["GET", auth],
    [
      "PUT",
      auth,
      {
        permissions: [
          { permissionCode: "user:manage:*", roleType: "MANAGER" },
          { permissionCode: "other:read:*" },
        ],
      },
    ],
  ]);
});

it.each(["read", "write"])("부서 권한 %s 실패를 전파한다", async (failure) => {
  let writes = 0;
  server.use(
    http.get(url, () =>
      failure === "read"
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json({ permissions: [] }),
    ),
    http.put(url, () => {
      writes++;
      return HttpResponse.json({}, { status: 500 });
    }),
  );
  await expect(
    addDepartmentPermission({ id: 2 }, { permissionCode: "user:manage:*" }),
  ).rejects.toMatchObject({ response: { status: 500 } });
  expect(writes).toBe(failure === "read" ? 0 : 1);
});
