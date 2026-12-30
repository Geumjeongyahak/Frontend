import "@/test/setup";
import {
  departmentQueryKeys,
  getDepartments as entityGetDepartments,
} from "@fsd/entities/organization/department";
import { queryKeys } from "@/lib/queryKeys";

import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { setAccessToken } from "@/api/client/tokenStorage";
import {
  addDepartmentPermission,
  deleteDepartment,
  getDepartmentDetail,
  getDepartments,
  removeDepartmentPermission,
} from "@/api/department/department.api";

it("부서 상세와 삭제의 경로와 인증을 유지한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const seen: string[] = [];
  server.use(
    http.get(API_BASE_URL + "/api/v1/departments/8", ({ request }) => {
      seen.push(request.method + " " + request.headers.get("authorization"));
      return HttpResponse.json({ id: 8, name: "운영부" });
    }),
    http.delete(API_BASE_URL + "/api/v1/departments/8", ({ request }) => {
      seen.push(request.method + " " + request.headers.get("authorization"));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await expect(getDepartmentDetail({ id: 8 })).resolves.toEqual({ id: 8, name: "운영부" });
  await expect(deleteDepartment({ id: 8 })).resolves.toBeUndefined();
  expect(seen).toEqual(["GET Bearer " + VALID_ACCESS_TOKEN, "DELETE Bearer " + VALID_ACCESS_TOKEN]);
});

it("권한 변환은 코드 없는 항목을 제외하고 역할별 중복을 제거한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  let body: unknown;
  server.use(
    http.get(API_BASE_URL + "/api/v1/departments/8", () =>
      HttpResponse.json({
        id: 8,
        permissions: [
          { code: "read", source: "MEMBER" },
          { permissionCode: "read", source: "MEMBER" },
          { permissionCode: "read", source: "MANAGER" },
          { name: "코드 없음" },
          { permissionCode: "manual", source: "MANUAL" },
        ],
      }),
    ),
    http.put(API_BASE_URL + "/api/v1/departments/8", async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ id: 8 });
    }),
  );
  await addDepartmentPermission({ id: 8 }, { permissionCode: "read", roleType: "MANAGER" });
  expect(body).toEqual({
    permissions: [
      { permissionCode: "read", roleType: "MEMBER" },
      { permissionCode: "read", roleType: "MANAGER" },
      { permissionCode: "manual" },
    ],
  });
  await removeDepartmentPermission({ id: 8 }, { permissionCode: "read", roleType: "MANAGER" });
  expect(body).toEqual({
    permissions: [{ permissionCode: "read", roleType: "MEMBER" }, { permissionCode: "manual" }],
  });
});

it("기존 관리자 키와 API는 Entity 공개 경로를 사용한다", () => {
  expect(getDepartments).toBe(entityGetDepartments);
  expect(queryKeys.admin.departments).toBe(departmentQueryKeys.admin.list);
  expect(queryKeys.admin.departmentDetail).toBe(departmentQueryKeys.admin.detail);
  expect(departmentQueryKeys.admin.list()).toEqual(["admin", "departments"]);
  expect(departmentQueryKeys.admin.detail(8)).toEqual(["admin", "departments", "detail", 8]);
  expect(queryKeys.siteContent.departments()).toEqual(["site-content", "departments"]);
});
