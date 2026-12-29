import { test, expect } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "./isolated-api";
import type { SubjectDetailResponseDto } from "../../../api/subject/subject.dto";

test("SCHEDULE-COPY-003 rejects a mixed conflict without saving the free period", async () => {
  verifyStack();
  const admin = await login("admin@example.test");
  const students = await apiRequest("GET", "students", undefined, admin);
  requireIsolation(students.status === 200 && Array.isArray(students.data));
  const classroomId = students.data
    .find((student) => student.name === "테스트학생")
    ?.classrooms?.find((room: { name: string }) => room.name === "테스트분반")?.id;
  requireIsolation(Number.isSafeInteger(classroomId));

  async function readSubjects() {
    const response = await apiRequest(
      "GET",
      "subjects?classroomId=" + classroomId,
      undefined,
      admin,
    );
    requireIsolation(response.status === 200 && Array.isArray(response.data));
    return (response.data as SubjectDetailResponseDto[]).sort(
      (a, b) => Number(a.id) - Number(b.id),
    );
  }
  // Only the original, empty timetable is a valid starting point.
  expect(await readSubjects()).toHaveLength(0);
  const source = { startAt: "2099-03-01", endAt: "2099-03-31" };
  const target = { startAt: "2099-04-01", endAt: "2099-04-30" };
  const ids: number[] = [];
  for (const [period, startTime, endTime] of [
    [1, "19:20:00", "20:00:00"],
    [2, "20:10:00", "20:50:00"],
  ] as const) {
    const created = await apiRequest(
      "POST",
      "subjects",
      {
        classroomId,
        name: "복사검증" + period,
        dayOfWeek: "MONDAY",
        period,
        ...source,
        startTime,
        endTime,
      },
      admin,
    );
    expect(created.status).toBe(201);
    const id = (created.data as SubjectDetailResponseDto).id;
    requireIsolation(typeof id === "number");
    ids.push(id);
  }
  const originals = await readSubjects();
  expect(originals.map((row) => row.id)).toEqual(ids);
  const copy = (subjectIds: number[]) =>
    apiRequest("POST", "subjects/copy", { ...target, subjectIds }, admin);
  expect((await copy([ids[0]])).status).toBe(201);
  const before = await readSubjects();
  expect(before).toHaveLength(3);
  expect(before).toEqual(
    expect.arrayContaining([
      ...originals,
      expect.objectContaining({ ...target, period: 1, name: "복사검증1" }),
    ]),
  );

  const conflict = await copy([ids[1], ids[0]]);
  expect(conflict.status).toBe(409);
  expect(conflict.data).toMatchObject({
    code: "BIZ-05-003",
    failures: [{ sourceSubjectId: ids[0] }],
  });
  expect(await readSubjects()).toEqual(before);
  expect((await copy([ids[1]])).status).toBe(201);
  const after = await readSubjects();
  expect(after).toHaveLength(4);
  expect(after).toEqual(
    expect.arrayContaining([
      ...before,
      expect.objectContaining({ ...target, period: 2, name: "복사검증2" }),
    ]),
  );
});
