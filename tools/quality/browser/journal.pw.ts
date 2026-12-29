import { test, expect } from "@playwright/test";
import { verifyStack, apiRequest, login, requireIsolation } from "./isolated-api";
import type { DailyScheduleDetailResponseDto } from "../../../api/dailySchedule/dailySchedule.dto";

test("JOURNAL-PARTIAL-001 repeated create after failed attendance is rejected without overwriting the journal", async () => {
  verifyStack();
  const admin = await login("admin@example.test");
  const me = await apiRequest("GET", "users/me", undefined, admin);
  const teacherId = (me.data as { id?: number }).id;
  requireIsolation(me.status === 200 && Number.isSafeInteger(teacherId));
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(students.status === 200 && Array.isArray(students.data));
  const classroomId = students.data
    .find((s) => s.name === "테스트학생")
    ?.classrooms?.find((c: { name: string }) => c.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));
  const lessonDate = "2099-05-04";
  const subject = await apiRequest(
    "POST",
    "subjects",
    {
      teacherId,
      classroomId,
      name: "일지검증",
      startAt: lessonDate,
      endAt: "2099-05-05",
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
  const lessonId = initial.lessons?.[0].lessonId;
  requireIsolation(Number.isSafeInteger(lessonId) && Number.isSafeInteger(initial.dailyScheduleId));
  const note = "부분 저장 검증";
  const create = () =>
    apiRequest(
      "POST",
      "daily-schedules/journal",
      { classroomId, lessonDate, personalInfoConsent: false, lessonJournals: [{ lessonId, note }] },
      admin,
    );
  expect((await create()).status).toBe(200);
  const saved = await read();
  expect(saved.lessons).toMatchObject([{ lessonId, note }]);
  const rejected = await apiRequest(
    "PATCH",
    "daily-schedules/" + initial.dailyScheduleId + "/student-attendances",
    { attendances: [] },
    admin,
  );
  expect(rejected.status).toBe(400);
  expect(await read()).toEqual(saved);
  expect((await create()).status).toBe(409);
  expect(await read()).toEqual(saved);
});
