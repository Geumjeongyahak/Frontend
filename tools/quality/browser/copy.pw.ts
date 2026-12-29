import { test, expect } from "@playwright/test";
import { apiRequest, login, requireIsolation, verifyStack } from "./isolated-api";
import type { SubjectDetailResponseDto } from "../../../api/subject/subject.dto";

test.use({ serviceWorkers: "block", timezoneId: "Asia/Seoul", locale: "ko-KR" });

test("SCHEDULE-COPY-003 rejects a mixed conflict without saving the free period", async ({
  page,
  context,
}) => {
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

  const source = { startAt: "2099-03-01", endAt: "2099-03-31" };
  const target = { startAt: "2099-04-01", endAt: "2099-04-30" };
  // Journal cases can run first. Preserve their subjects and require both test months to be empty.
  const existing = await readSubjects();
  for (const row of existing) {
    requireIsolation(
      Boolean(
        row.startAt && row.endAt && (row.endAt < source.startAt || row.startAt > target.endAt),
      ),
    );
  }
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
  expect(originals).toHaveLength(existing.length + 2);
  expect(originals.slice(0, existing.length)).toEqual(existing);
  expect(originals.slice(existing.length).map((row) => row.id)).toEqual(ids);
  const copy = (subjectIds: number[]) =>
    apiRequest("POST", "subjects/copy", { ...target, subjectIds }, admin);
  expect((await copy([ids[0]])).status).toBe(201);
  const before = await readSubjects();
  expect(before).toHaveLength(existing.length + 3);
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

  const site = "http://127.0.0.1:3000";
  const api = "http://127.0.0.1:18080";
  await context.route("**/*", (route) =>
    [site, api].includes(new URL(route.request().url()).origin) ? route.continue() : route.abort(),
  );
  await page.routeWebSocket("**/*", (socket) => socket.close());
  await page.clock.setFixedTime(new Date("2099-03-15T12:00:00+09:00"));
  await page.goto(site + "/admin/login");
  const form = page.getByRole("form", { name: "로그인 폼" });
  await form.getByLabel("이메일", { exact: true }).fill("admin@example.test");
  await form.getByLabel("비밀번호", { exact: true }).fill("BrowserOnly1!");
  await form.getByRole("button", { name: "로그인", exact: true }).click();
  await page
    .getByRole("navigation", { name: "관리자 메뉴" })
    .getByRole("button", { name: "수업 관리", exact: true })
    .click();
  await expect(page.getByText("복사검증2", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "시간표 설정", exact: true }).click();
  await page.getByRole("button", { name: "시간표 복사", exact: true }).click();
  const modal = page.getByRole("dialog", { name: "시간표 복사" });
  await expect(modal.getByLabel("시작일")).toHaveValue(target.startAt);
  await expect(modal.getByLabel("종료일")).toHaveValue(target.endAt);
  const response = page.waitForResponse(
    (r) => r.url() === api + "/api/v1/subjects/copy" && r.request().method() === "POST",
  );
  await modal.getByRole("button", { name: "복사", exact: true }).click();
  const rejected = await response;
  expect(rejected.status()).toBe(409);
  expect(rejected.request().postDataJSON()).toEqual({ ...target, subjectIds: ids });
  await expect(modal.getByRole("alert")).toContainText("복사검증1");
  await expect(modal.getByLabel("시작일")).toHaveValue(target.startAt);
  await expect(modal.getByLabel("종료일")).toHaveValue(target.endAt);
  expect(await readSubjects()).toEqual(before);
  expect((await copy([ids[1]])).status).toBe(201);
  const after = await readSubjects();
  expect(after).toHaveLength(existing.length + 4);
  expect(after).toEqual(
    expect.arrayContaining([
      ...before,
      expect.objectContaining({ ...target, period: 2, name: "복사검증2" }),
    ]),
  );
});
