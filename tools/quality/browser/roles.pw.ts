import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { verifyStack, login, apiRequest, requireIsolation } from "./isolated-api";
test("isolated manager and volunteer sign in with role-specific access", async () => {
  verifyStack();
  const admin = await login("admin@example.test");
  const guest = await login("guest@example.test");
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(
    students.status === 200 &&
      Array.isArray(students.data) &&
      students.data.some((student: { name?: string }) => student.name === "테스트학생"),
  );
  const guestStudents = await apiRequest("GET", "students", undefined, guest);
  requireIsolation(guestStudents.status === 403);

  for (const role of ["MANAGER", "VOLUNTEER"] as const) {
    const email = role.toLowerCase() + "-" + randomUUID() + "@example.test";
    const created = await apiRequest(
      "POST",
      "users",
      {
        email,
        name: role === "MANAGER" ? "테스트운영진" : "테스트교원",
        password: "BrowserOnly1!",
        birthDate: "1990-01-01",
        role,
      },
      admin,
    );
    requireIsolation(created.status === 201);
    const token = await login(email);
    const me = await apiRequest("GET", "users/me", undefined, token);
    // Avoid assertion diagnostics containing credentials or full API responses.
    expect(me.status === 200 && (me.data as { role?: string })?.role === role).toBeTruthy();
    const roster = await apiRequest("GET", "students", undefined, token);
    expect(
      roster.status === 200 &&
        Array.isArray(roster.data) &&
        roster.data.some((student: { name?: string }) => student.name === "테스트학생"),
    ).toBeTruthy();
    const users = await apiRequest("GET", "users", undefined, token);
    expect(users.status).toBe(403);
  }
});
