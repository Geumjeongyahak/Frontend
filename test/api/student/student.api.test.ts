import "@/test/setup";

import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { STUDENT_LIST_RESPONSE } from "@/mocks/handlers/student.handlers";
import { server } from "@/mocks/server";
import { setAccessToken } from "@fsd/shared/api/http";

import {
  addStudentToClassroom,
  createStudent,
  getStudents,
  removeStudentFromClassroom,
  updateStudent,
} from "@fsd/entities/organization/student";

describe("student.api", () => {
  it("returns students with auth header and query params", async () => {
    setAccessToken(VALID_ACCESS_TOKEN);

    let observedAuthorizationHeader: string | null = null;
    let observedQueryString = "";

    server.use(
      http.get(`${API_BASE_URL}/api/v1/students`, ({ request }) => {
        observedAuthorizationHeader = request.headers.get("authorization");
        observedQueryString = new URL(request.url).search;
        return HttpResponse.json(STUDENT_LIST_RESPONSE);
      }),
    );

    const response = await getStudents({ status: "ENROLLED", classroomId: 1 });

    expect(response).toEqual(STUDENT_LIST_RESPONSE);
    expect(observedAuthorizationHeader).toBe(`Bearer ${VALID_ACCESS_TOKEN}`);
    expect(observedQueryString).toContain("status=ENROLLED");
    expect(observedQueryString).toContain("classroomId=1");
  });

  it("creates a student with the expected POST body", async () => {
    setAccessToken(VALID_ACCESS_TOKEN);

    let observedBody: unknown;

    server.use(
      http.post(`${API_BASE_URL}/api/v1/students`, async ({ request }) => {
        observedBody = await request.json();
        return HttpResponse.json({
          id: 2,
          name: "Park Student",
          phoneNumber: "010-4444-5555",
          description: "New student",
          classrooms: [{ id: 2, name: "장미반" }],
          status: "ENROLLED",
        });
      }),
    );

    const response = await createStudent({
      name: "Park Student",
      phoneNumber: "010-4444-5555",
      description: "New student",
      classroomIds: [2],
    });

    expect(response.name).toBe("Park Student");
    expect(response.classrooms).toEqual([{ id: 2, name: "장미반" }]);
    expect(observedBody).toEqual({
      name: "Park Student",
      phoneNumber: "010-4444-5555",
      description: "New student",
      classroomIds: [2],
    });
  });

  it("throws when updating a missing student fails", async () => {
    setAccessToken(VALID_ACCESS_TOKEN);

    server.use(
      http.patch(`${API_BASE_URL}/api/v1/students/999`, () => {
        return HttpResponse.json({ message: "Student not found" }, { status: 404 });
      }),
    );

    await expect(updateStudent({ studentId: 999 }, { status: "COMPLETED" })).rejects.toMatchObject({
      response: { status: 404 },
    });
  });

  it("adds a classroom with a bodyless PUT and returns the updated student", async () => {
    const student = {
      ...STUDENT_LIST_RESPONSE[0],
      classrooms: [...STUDENT_LIST_RESPONSE[0].classrooms, { id: 2, name: "장미반" }],
    };
    let requestBody: string | undefined;
    server.use(
      http.put(`${API_BASE_URL}/api/v1/students/1/classrooms/2`, async ({ request }) => {
        requestBody = await request.text();
        return HttpResponse.json(student);
      }),
    );

    await expect(addStudentToClassroom({ studentId: 1, classroomId: 2 })).resolves.toEqual(student);
    expect(requestBody).toBe("");
  });

  it("removes just the selected classroom with a bodyless DELETE and accepts 204", async () => {
    let requestBody: string | undefined;
    server.use(
      http.delete(`${API_BASE_URL}/api/v1/students/1/classrooms/2`, async ({ request }) => {
        requestBody = await request.text();
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(
      removeStudentFromClassroom({ studentId: 1, classroomId: 2 }),
    ).resolves.toBeUndefined();
    expect(requestBody).toBe("");
  });

  it("preserves the server error when the membership was already removed", async () => {
    server.use(
      http.delete(`${API_BASE_URL}/api/v1/students/1/classrooms/2`, () =>
        HttpResponse.json({ code: "RES-04-002" }, { status: 404 }),
      ),
    );

    await expect(
      removeStudentFromClassroom({ studentId: 1, classroomId: 2 }),
    ).rejects.toMatchObject({
      response: { status: 404, data: { code: "RES-04-002" } },
    });
  });
});
