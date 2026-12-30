import "./setup";

import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { setAccessToken } from "@/api/client/tokenStorage";
import {
  cancelTeacherApplication,
  getMyTeacherApplication,
  getTeacherApplication,
  updateTeacherApplication,
} from "@/api/teacherApplication/teacherApplication.api";
import type { UpdateTeacherApplicationRequestDto } from "@/api/teacherApplication/teacherApplication.dto";
import { queryKeys } from "@/lib/queryKeys";
import { teacherApplicationQueryKeys } from "@fsd/entities/organization/teacher-application";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const endpoint = API_BASE_URL + "/api/v1/teacher-applications";
const admin = API_BASE_URL + "/api/v1/admin/teacher-applications";
const body: UpdateTeacherApplicationRequestDto = {
  birthDate: "1990-01-01",
  phoneNumber: "010-0000-0000",
  email: "applicant@example.test",
  address: "합성 주소",
  educationAndMajor: "합성 학력",
  preferredSubjectId: 7,
  motivation: "동기",
  desiredTeacherImage: "목표",
  meaningOfSharing: "나눔",
};

describe("teacher application authenticated contracts", () => {
  it("retains my and admin response shapes, update and cancellation requests", async () => {
    setAccessToken(VALID_ACCESS_TOKEN);
    const requests: unknown[] = [];
    async function capture(request: Request) {
      requests.push([
        request.method,
        new URL(request.url).pathname,
        request.headers.get("authorization"),
        request.method === "PATCH" ? await request.json() : null,
      ]);
    }
    server.use(
      http.get(endpoint + "/me", async ({ request }) => {
        await capture(request);
        return HttpResponse.json({ exists: true, application: { id: 12, status: "PENDING" } });
      }),
      http.get(admin + "/12", async ({ request }) => {
        await capture(request);
        return HttpResponse.json({ id: 12, applicantId: 34 });
      }),
      http.patch(endpoint + "/12", async ({ request }) => {
        await capture(request);
        return HttpResponse.json({ id: 12, status: "PENDING" });
      }),
      http.delete(endpoint + "/12", async ({ request }) => {
        await capture(request);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await expect(getMyTeacherApplication()).resolves.toEqual({
      exists: true,
      application: { id: 12, status: "PENDING" },
    });
    await expect(getTeacherApplication({ applicationId: 12 })).resolves.toEqual({
      id: 12,
      applicantId: 34,
    });
    await expect(updateTeacherApplication({ applicationId: 12 }, body)).resolves.toEqual({
      id: 12,
      status: "PENDING",
    });
    await expect(cancelTeacherApplication({ applicationId: 12 })).resolves.toBeUndefined();
    const authorization = "Bearer " + VALID_ACCESS_TOKEN;
    expect(requests).toEqual([
      ["GET", "/api/v1/teacher-applications/me", authorization, null],
      ["GET", "/api/v1/admin/teacher-applications/12", authorization, null],
      ["PATCH", "/api/v1/teacher-applications/12", authorization, body],
      ["DELETE", "/api/v1/teacher-applications/12", authorization, null],
    ]);
  });

  it("propagates denied cancellation and review details", async () => {
    setAccessToken(VALID_ACCESS_TOKEN);
    server.use(
      http.delete(endpoint + "/12", () => HttpResponse.json({}, { status: 403 })),
      http.get(admin + "/12", () => HttpResponse.json({}, { status: 403 })),
    );
    await expect(cancelTeacherApplication({ applicationId: 12 })).rejects.toMatchObject({
      response: { status: 403 },
    });
    await expect(getTeacherApplication({ applicationId: 12 })).rejects.toMatchObject({
      response: { status: 403 },
    });
  });

  it("retains legacy query keys", () => {
    expect(queryKeys.teacherApplications).toBe(teacherApplicationQueryKeys);
    expect(queryKeys.teacherApplications.my()).toEqual(["teacher-applications", "me"]);
    expect(queryKeys.teacherApplications.availableSchedules()).toEqual([
      "teacher-applications",
      "available-schedules",
    ]);
    expect(queryKeys.teacherApplications.adminList()).toEqual([
      "admin",
      "teacher-applications",
      "list",
      {},
    ]);
    expect(queryKeys.teacherApplications.adminDetail(12)).toEqual([
      "admin",
      "teacher-applications",
      "detail",
      12,
    ]);
  });
});
