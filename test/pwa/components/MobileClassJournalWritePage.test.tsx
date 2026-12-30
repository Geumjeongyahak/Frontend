import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MobileClassJournalWritePage from "@fsd/_app/routes/mobile-class-journal-write";
import { getKstTodayIsoDate } from "@fsd/shared/lib";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createJournal: vi.fn(),
  updateJournal: vi.fn(),
  updateStudentAttendances: vi.fn(),
  checkOutTeacherAttendance: vi.fn(),
  getDailyScheduleDetailIfExists: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 7, name: "교사", residentRegistrationNumberPrefix: "900101" },
  }),
}));
vi.mock("react-toastify", () => ({
  toast: { success: mocks.success, error: mocks.error, info: mocks.info },
}));
vi.mock("@fsd/entities/learning/daily-schedule", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/daily-schedule")>()),
  createJournal: mocks.createJournal,
  updateJournal: mocks.updateJournal,
  updateStudentAttendances: mocks.updateStudentAttendances,
  checkOutTeacherAttendance: mocks.checkOutTeacherAttendance,
  getDailyScheduleDetailIfExists: mocks.getDailyScheduleDetailIfExists,
}));
vi.mock("@fsd/entities/learning/lesson", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/lesson")>()),
  getMyLessons: vi.fn(),
}));
vi.mock("@fsd/entities/learning/subject", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/subject")>()),
  getMyAssignedSubjects: vi.fn(),
}));
vi.mock("@fsd/entities/organization/student", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/student")>()),
  getStudents: vi.fn(),
}));
vi.mock("@fsd/shared/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/shared/ui")>()),
  MobileRequestShell: ({ children }: { children: React.ReactNode }) => children,
}));

import { getMyLessons } from "@fsd/entities/learning/lesson";
import { getMyAssignedSubjects } from "@fsd/entities/learning/subject";
import { getStudents } from "@fsd/entities/organization/student";

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  window.sessionStorage.clear();
  mocks.updateStudentAttendances.mockReset();
  const date = getKstTodayIsoDate();
  vi.mocked(getMyLessons).mockResolvedValue([
    { lessonId: 11, classroomId: 3, classroomName: "장미반", date, period: 1 },
  ]);
  vi.mocked(getMyAssignedSubjects).mockResolvedValue([]);
  vi.mocked(getStudents).mockResolvedValue([
    { id: 21, name: "학생", classrooms: [{ id: 3, name: "장미반" }] },
  ]);
  mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
    dailyScheduleId: 31,
    lessonDate: date,
    teacherAttendance: { status: "PRESENT", isCheckedOut: false },
    lessons: [{ lessonId: 11, period: 1, note: "" }],
    studentAttendances: [],
  });
  mocks.createJournal.mockResolvedValue({ dailyScheduleId: 31 });
  mocks.updateJournal.mockResolvedValue({ dailyScheduleId: 31 });
  mocks.updateStudentAttendances.mockResolvedValue({ dailyScheduleId: 31 });
  mocks.checkOutTeacherAttendance.mockResolvedValue({ dailyScheduleId: 31 });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  client.clear();
  vi.unstubAllGlobals();
});

async function renderPage(existingNote = "", expectStudents = true) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MobileClassJournalWritePage />
      </QueryClientProvider>,
    );
  });
  // Wait for both queries and the initialized form controls.
  await vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const field = container.querySelector<HTMLTextAreaElement>("#mobile-journal-lesson-1");
    expect(field?.value).toBe(existingNote);
    expect(field?.disabled).toBe(Boolean(existingNote));
    if (expectStudents)
      expect(container.querySelector('select[aria-label="학생 출석 상태"]')).not.toBeNull();
    expect(client.isFetching()).toBe(0);
  });
}

async function enterNote(note: string) {
  const field = container.querySelector<HTMLTextAreaElement>("#mobile-journal-lesson-1")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field, note);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

async function clickAction(label: string) {
  const button = [...container.querySelectorAll("button")]
    .reverse()
    .find((item) => item.textContent?.trim() === label);
  expect(button).toBeDefined();
  await act(async () => {
    button!.click();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("mobile classroom name", () => {
  it("keeps the untrimmed detail name ahead of the student classroom", async () => {
    vi.mocked(getMyLessons).mockResolvedValue([
      { lessonId: 11, classroomId: 3, classroomName: " ", date: getKstTodayIsoDate(), period: 1 },
    ]);
    mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
      dailyScheduleId: 31,
      lessonDate: getKstTodayIsoDate(),
      classroomName: "  상세반  ",
      teacherAttendance: { status: "PRESENT", isCheckedOut: false },
      lessons: [{ lessonId: 11, period: 1, note: "" }],
      studentAttendances: [],
    });
    await renderPage();
    const label = [...container.querySelectorAll("label")].find(
      (item) => item.textContent === "담당 반",
    );
    expect(label?.parentElement?.textContent).toBe("담당 반  상세반  ");
  });
});

describe("JOURNAL-PARTIAL-001 / ATTENDANCE-CHECKOUT-001", () => {
  it("keeps the form open on attendance failure and retries the existing submission sequence", async () => {
    mocks.updateStudentAttendances.mockRejectedValueOnce(new Error("출석 저장 실패"));
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.createJournal).toHaveBeenCalledTimes(1);
    expect(mocks.updateStudentAttendances).toHaveBeenCalledWith(
      { dailyScheduleId: 31 },
      { attendances: [{ studentId: 21, status: "ABSENT" }] },
    );
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(container.querySelector<HTMLTextAreaElement>("#mobile-journal-lesson-1")?.value).toBe(
      "수업 내용",
    );

    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    // The current client does not cache the successful create on a partial failure.
    expect(mocks.createJournal).toHaveBeenCalledTimes(2);
    expect(mocks.createJournal.mock.calls[0][0]).toMatchObject({
      classroomId: 3,
      lessonJournals: [{ lessonId: 11, note: "수업 내용" }],
    });
    expect(mocks.createJournal.mock.calls[1][0]).toEqual(mocks.createJournal.mock.calls[0][0]);
    expect(mocks.updateStudentAttendances).toHaveBeenCalledTimes(2);
    expect(mocks.checkOutTeacherAttendance).toHaveBeenCalledTimes(1);
    expect(mocks.checkOutTeacherAttendance).toHaveBeenCalledWith({ dailyScheduleId: 31 });
    expect(mocks.success).toHaveBeenCalled();
  });

  it("updates an existing journal after editing without another checkout", async () => {
    mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
      dailyScheduleId: 31,
      lessonDate: getKstTodayIsoDate(),
      teacherAttendance: { status: "PRESENT", isCheckedOut: true },
      lessons: [{ lessonId: 11, period: 1, note: "기존 내용" }],
      studentAttendances: [],
    });
    await renderPage("기존 내용");
    await clickAction("수정");
    await enterNote("수정 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.updateJournal).toHaveBeenCalledWith(
      { dailyScheduleId: 31 },
      expect.objectContaining({ lessonJournals: [{ lessonId: 11, note: "수정 내용" }] }),
    );
    expect(mocks.createJournal).not.toHaveBeenCalled();
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });

  it("does not check out again when a new journal belongs to an already checked-out teacher", async () => {
    mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
      dailyScheduleId: 31,
      lessonDate: getKstTodayIsoDate(),
      isTeacherCheckedOut: true,
      teacherAttendance: { status: "PRESENT" },
      lessons: [{ lessonId: 11, period: 1, note: "" }],
      studentAttendances: [],
    });
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.createJournal).toHaveBeenCalledTimes(1);
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });
});

describe("mobile journal submission boundaries", () => {
  it("stops after checkout failure and retains the form without success effects", async () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    mocks.checkOutTeacherAttendance.mockRejectedValueOnce(new Error("퇴근 실패"));
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.createJournal).toHaveBeenCalledTimes(1);
    expect(mocks.updateStudentAttendances).toHaveBeenCalledTimes(1);
    expect(mocks.checkOutTeacherAttendance).toHaveBeenCalledWith({ dailyScheduleId: 31 });
    expect(mocks.createJournal.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.updateStudentAttendances.mock.invocationCallOrder[0],
    );
    expect(mocks.updateStudentAttendances.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.checkOutTeacherAttendance.mock.invocationCallOrder[0],
    );
    expect(invalidate).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem("mobile-home-attendance-success")).toBeNull();
    expect(container.querySelector<HTMLTextAreaElement>("#mobile-journal-lesson-1")?.value).toBe(
      "수업 내용",
    );
  });

  it("rejects blank notes before sending any request", async () => {
    await renderPage();
    await enterNote("   ");
    await clickAction("제출");
    expect(mocks.error).toHaveBeenCalledWith("수업 내용을 한 교시 이상 입력해 주세요.");
    expect(mocks.createJournal).not.toHaveBeenCalled();
    expect(mocks.updateStudentAttendances).not.toHaveBeenCalled();
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });

  it("skips student attendance when there are no students and invalidates caches on success", async () => {
    vi.mocked(getStudents).mockResolvedValue([]);
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await renderPage("", false);
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.updateStudentAttendances).not.toHaveBeenCalled();
    expect(mocks.checkOutTeacherAttendance).toHaveBeenCalledWith({ dailyScheduleId: 31 });
    expect(invalidate.mock.calls.map(([options]) => options?.queryKey)).toEqual([
      ["daily-schedules", "list"],
      ["daily-schedules", "detail"],
      ["mobile-home", "daily-schedule"],
    ]);
    expect(window.sessionStorage.getItem("mobile-home-attendance-success")).toBe("checkout");
    expect(mocks.checkOutTeacherAttendance.mock.invocationCallOrder[0]).toBeLessThan(
      invalidate.mock.invocationCallOrder[0],
    );
    expect(invalidate.mock.invocationCallOrder[2]).toBeLessThan(
      mocks.success.mock.invocationCallOrder[0],
    );
    expect(mocks.success.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.push.mock.invocationCallOrder[0],
    );
  });

  it("skips subsequent requests if the create response has no numeric ID", async () => {
    mocks.createJournal.mockResolvedValueOnce({});
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.updateStudentAttendances).not.toHaveBeenCalled();
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });

  it("skips checkout if the attendance response has no numeric ID", async () => {
    mocks.updateStudentAttendances.mockResolvedValueOnce({});
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.updateStudentAttendances).toHaveBeenCalledWith(
      { dailyScheduleId: 31 },
      { attendances: [{ studentId: 21, status: "ABSENT" }] },
    );
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });
});

describe("mobile journal checkout conditions", () => {
  it("passes each previous response ID to the next request", async () => {
    mocks.createJournal.mockResolvedValueOnce({ dailyScheduleId: 41 });
    mocks.updateStudentAttendances.mockResolvedValueOnce({ dailyScheduleId: 42 });
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.updateStudentAttendances).toHaveBeenCalledWith(
      { dailyScheduleId: 41 },
      { attendances: [{ studentId: 21, status: "ABSENT" }] },
    );
    expect(mocks.checkOutTeacherAttendance).toHaveBeenCalledWith({ dailyScheduleId: 42 });
  });

  it("does not check out a new journal when the nested attendance flag is already set", async () => {
    mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
      dailyScheduleId: 31,
      lessonDate: getKstTodayIsoDate(),
      teacherAttendance: { status: "PRESENT", isCheckedOut: true },
      lessons: [{ lessonId: 11, period: 1, note: "" }],
      studentAttendances: [],
    });
    await renderPage();
    await enterNote("수업 내용");
    await clickAction("제출");
    await vi.waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.createJournal).toHaveBeenCalledTimes(1);
    expect(mocks.updateStudentAttendances).toHaveBeenCalledTimes(1);
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });
});

describe("mobile journal submission eligibility", () => {
  it("blocks submission when there are no lessons today", async () => {
    vi.mocked(getMyLessons).mockResolvedValue([]);
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <MobileClassJournalWritePage />
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() =>
      expect(container.textContent).toContain("오늘은 작성할 수업이 없습니다."),
    );
    const submit = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "제출",
    );
    expect(submit?.disabled).toBe(true);
    await act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.info).toHaveBeenCalledWith("오늘은 수업이 없습니다.");
    expect(mocks.createJournal).not.toHaveBeenCalled();
  });

  it("blocks submission before teacher attendance is present", async () => {
    mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
      dailyScheduleId: 31,
      lessonDate: getKstTodayIsoDate(),
      teacherAttendance: { status: "ABSENT" },
      lessons: [{ lessonId: 11, period: 1, note: "" }],
      studentAttendances: [],
    });
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <MobileClassJournalWritePage />
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() => expect(container.textContent).toContain("아직 출근 전입니다."));
    const submit = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "제출",
    );
    expect(submit?.disabled).toBe(true);
    await act(async () => {
      container
        .querySelector("form")!
        .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(mocks.info).toHaveBeenCalledWith(
      "아직 출근 전입니다. 출근을 완료한 뒤 작성할 수 있습니다.",
    );
    expect(mocks.createJournal).not.toHaveBeenCalled();
  });
});

it("stops before checkout when the attendance response is missing", async () => {
  mocks.updateStudentAttendances.mockResolvedValueOnce(undefined);
  await renderPage();
  await enterNote("수업 내용");
  await clickAction("제출");
  await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
});
it("resets only the changed part of a draft when schedule data is refreshed", async () => {
  await renderPage();
  await enterNote("작성 중인 수업");
  const key = ["daily-schedules", "detail", 3, getKstTodayIsoDate()];
  const initial = client.getQueryData<object>(key);
  expect(initial).toBeDefined();
  const attendance = [{ studentId: 21, status: "PRESENT" }];
  await act(async () => {
    client.setQueryData(key, { ...initial, studentAttendances: attendance });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  const status = () =>
    container.querySelector<HTMLSelectElement>('select[aria-label="학생 출석 상태"]')?.value;
  const note = () =>
    container.querySelector<HTMLTextAreaElement>("#mobile-journal-lesson-1")?.value;
  await vi.waitFor(() => expect(status()).toBe("PRESENT"));
  expect(note()).toBe("작성 중인 수업");
  act(() => {
    const select = container.querySelector<HTMLSelectElement>(
      'select[aria-label="학생 출석 상태"]',
    )!;
    select.value = "ABSENT";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(status()).toBe("ABSENT");
  await act(async () => {
    client.setQueryData(key, {
      ...initial,
      studentAttendances: attendance,
      lessons: [{ lessonId: 11, period: 1, note: "저장된 내용" }],
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  await vi.waitFor(() => expect(note()).toBe("저장된 내용"));
  expect(status()).toBe("ABSENT");
  expect(mocks.createJournal).not.toHaveBeenCalled();
  expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
});
