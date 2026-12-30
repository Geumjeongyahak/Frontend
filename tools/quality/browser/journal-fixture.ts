import { randomUUID } from "node:crypto";
import { expect } from "@playwright/test";
import { verifyStack, apiRequest, login, requireIsolation } from "./isolated-api";
import type { DailyScheduleDetailResponseDto } from "../../../api/dailySchedule/dailySchedule.dto";
export async function prepareJournal(lessonDate: string, lessonEndDate: string, checkedIn = true) {
  verifyStack();
  const admin = await login("admin@example.test");
  const email = "teacher-" + randomUUID() + "@example.test";
  const password = "BrowserOnly1!";
  const user = await apiRequest(
    "POST",
    "users",
    { email, password, name: "일지교원", birthDate: "1990-01-01", role: "VOLUNTEER" },
    admin,
  );
  requireIsolation(user.status === 201);
  const teacher = await login(email);

  const me = await apiRequest("GET", "users/me", undefined, teacher);
  const teacherId = (me.data as { id?: number }).id;
  requireIsolation(me.status === 200 && Number.isSafeInteger(teacherId));
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(students.status === 200 && Array.isArray(students.data));
  const classroomId = students.data
    .find((s) => s.name === "테스트학생")
    ?.classrooms?.find((c: { name: string }) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));

  const subject = await apiRequest(
    "POST",
    "subjects",
    {
      teacherId,
      classroomId,
      name: "모바일검증",
      startAt: lessonDate,
      endAt: lessonEndDate,
      dayOfWeek: "MONDAY",
      period: 1,
      startTime: "19:20:00",
      endTime: "20:00:00",
    },
    admin,
  );
  expect(subject.status).toBe(201);
  const read = async () => {
    const r = await apiRequest(
      "GET",
      "daily-schedules/detail?classroomId=" + classroomId + "&lessonDate=" + lessonDate,
      undefined,
      admin,
    );
    expect(r.status).toBe(200);
    return r.data as DailyScheduleDetailResponseDto;
  };
  const initial = await read();
  expect(initial.lessons).toHaveLength(1);

  const path = "daily-schedules/" + initial.dailyScheduleId;
  if (checkedIn) {
    const adjusted = await apiRequest(
      "PATCH",
      path + "/teacher-attendance/adjustment",
      { status: "PRESENT", attendedAt: lessonDate + "T19:20:00", checkedOutAt: null },
      admin,
    );
    expect(adjusted.status).toBe(200);
  }
  return { admin, email, password, initial, path, read };
}
