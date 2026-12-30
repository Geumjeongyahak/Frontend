import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ClassJournalCreatePage from "@/components/staff/class-management/class-journal/ClassJournalCreatePage";
import { getKstTodayIsoDate } from "@/utils/kstShortDate";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createJournal: vi.fn(),
  updateStudentAttendances: vi.fn(),
  checkOutTeacherAttendance: vi.fn(),
  getDailyScheduleDetailIfExists: vi.fn(),
  getMyLessons: vi.fn(),
  getMyAssignedSubjects: vi.fn(),
  getStudents: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 7, name: "교원", residentRegistrationNumberPrefix: " 900101 " },
  }),
}));
vi.mock("react-toastify", () => ({
  toast: { success: mocks.success, error: mocks.error, info: mocks.info },
}));
vi.mock("@fsd/entities/learning/daily-schedule", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/daily-schedule")>()),
  createJournal: mocks.createJournal,
  updateStudentAttendances: mocks.updateStudentAttendances,
  checkOutTeacherAttendance: mocks.checkOutTeacherAttendance,
  getDailyScheduleDetailIfExists: mocks.getDailyScheduleDetailIfExists,
}));
vi.mock("@fsd/entities/learning/lesson", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/lesson")>()),
  getMyLessons: mocks.getMyLessons,
}));
vi.mock("@fsd/entities/learning/subject", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/subject")>()),
  getMyAssignedSubjects: mocks.getMyAssignedSubjects,
}));
vi.mock("@fsd/entities/organization/student", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/student")>()),
  getStudents: mocks.getStudents,
}));

let client: QueryClient;

beforeEach(() => {
  vi.resetAllMocks();
  const date = getKstTodayIsoDate();
  mocks.getMyLessons.mockResolvedValue([
    { lessonId: 11, classroomId: 3, classroomName: "장미반", date, period: 1 },
  ]);
  mocks.getMyAssignedSubjects.mockResolvedValue([]);
  mocks.getStudents.mockResolvedValue([
    { id: 21, name: "학생 A", classrooms: [{ id: 3 }] },
    { id: 22, name: "학생 B", classrooms: [{ id: 3 }] },
    { name: "ID 없음", classrooms: [{ id: 3 }] },
    { id: 99, name: "다른 반", classrooms: [{ id: 4 }] },
  ]);
  mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
    lessonDate: date,
    teacherAttendance: { status: "PRESENT" },
    lessons: [
      { lessonId: 13, period: 3 },
      { lessonId: 11, period: 1 },
      { lessonId: 12, period: 2 },
    ],
  });
  mocks.createJournal.mockResolvedValue({ dailyScheduleId: 31 });
  mocks.updateStudentAttendances.mockResolvedValue({ dailyScheduleId: 31, lessons: [] });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});

afterEach(() => {
  cleanup();
  client.clear();
});

async function openForm() {
  render(
    <QueryClientProvider client={client}>
      <ClassJournalCreatePage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(
      (screen.getByRole("button", { name: "수업 일지 제출하기" }) as HTMLButtonElement).disabled,
    ).toBe(false),
  );
  await waitFor(() =>
    expect((screen.getByLabelText("1번 학생 이름") as HTMLInputElement).value).toBe("학생 A"),
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));
}

function enterNotes() {
  fireEvent.change(screen.getByLabelText("3교시"), { target: { value: "  셋째  " } });
  fireEvent.change(screen.getByLabelText("1교시"), { target: { value: "  첫째  " } });
  fireEvent.change(screen.getByLabelText("2교시"), { target: { value: "   " } });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "수업 일지 제출하기" }));
}

describe("PC classroom name", () => {
  it("falls back from a blank detail name to the first matching student classroom without trimming it", async () => {
    const date = getKstTodayIsoDate();
    mocks.getMyLessons.mockResolvedValue([
      { lessonId: 11, classroomId: 3, classroomName: " ", date, period: 1 },
    ]);
    mocks.getStudents.mockResolvedValue([
      { id: 21, name: "학생 A", classrooms: [{ id: 3, name: "  학생반  " }] },
      { id: 22, name: "학생 B", classrooms: [{ id: 3, name: "다른 이름" }] },
    ]);
    mocks.getDailyScheduleDetailIfExists.mockResolvedValue({
      lessonDate: date,
      classroomName: "  ",
      teacherAttendance: { status: "PRESENT" },
      lessons: [{ lessonId: 11, period: 1 }],
    });
    await openForm();
    expect((screen.getByLabelText("담당 반") as HTMLInputElement).value).toBe("  학생반  ");
  });
});

describe("PC journal creation", () => {
  it("submits ordered trimmed notes and enrolled student attendance, then caches and navigates", async () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const setData = vi.spyOn(client, "setQueryData");
    await openForm();
    enterNotes();
    fireEvent.change(screen.getByLabelText("1번 학생 출석 상태"), { target: { value: "PRESENT" } });
    fireEvent.change(screen.getByLabelText("2번 학생 출석 상태"), { target: { value: "LATE" } });
    submit();
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/staff/class-management/class-journal/31"),
    );
    expect(mocks.createJournal).toHaveBeenCalledWith({
      lessonDate: getKstTodayIsoDate(),
      classroomId: 3,
      personalInfoConsent: true,
      residentRegistrationNumberPrefix: "900101",
      lessonJournals: [
        { lessonId: 11, note: "첫째" },
        { lessonId: 13, note: "셋째" },
      ],
    });
    expect(mocks.updateStudentAttendances).toHaveBeenCalledWith(
      { dailyScheduleId: 31 },
      {
        attendances: [
          { studentId: 21, status: "PRESENT" },
          { studentId: 22, status: "LATE" },
        ],
      },
    );
    expect(mocks.createJournal.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.updateStudentAttendances.mock.invocationCallOrder[0],
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["daily-schedules", "list"] });
    expect(setData).toHaveBeenCalledWith(["daily-schedules", "detail", 31], {
      dailyScheduleId: 31,
      lessons: [],
    });
    expect(mocks.updateStudentAttendances.mock.invocationCallOrder[0]).toBeLessThan(
      invalidate.mock.invocationCallOrder[0],
    );
    expect(invalidate.mock.invocationCallOrder[0]).toBeLessThan(
      setData.mock.invocationCallOrder[0],
    );
    expect(setData.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.push.mock.invocationCallOrder[0],
    );
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });

  it("requires consent and at least one nonblank note", async () => {
    await openForm();
    fireEvent.click(screen.getByLabelText("정보 제공 동의"));
    submit();
    expect(mocks.error).toHaveBeenCalledWith("개인정보 제공 동의가 필요합니다.");
    fireEvent.click(screen.getByLabelText("정보 제공 동의"));
    fireEvent.change(screen.getByLabelText("1교시"), { target: { value: "   " } });
    submit();
    expect(mocks.error).toHaveBeenCalledWith("수업 내용을 한 교시 이상 입력해 주세요.");
    expect(mocks.createJournal).not.toHaveBeenCalled();
    expect(mocks.updateStudentAttendances).not.toHaveBeenCalled();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it.each(["journal", "attendance"] as const)(
    "keeps the form on %s failure and retries the existing sequence",
    async (stage) => {
      const invalidate = vi.spyOn(client, "invalidateQueries");
      if (stage === "journal") mocks.createJournal.mockRejectedValueOnce(new Error("저장 실패"));
      else mocks.updateStudentAttendances.mockRejectedValueOnce(new Error("출석 실패"));
      await openForm();
      enterNotes();
      submit();
      await waitFor(() => expect(mocks.error).toHaveBeenCalled());
      expect(mocks.updateStudentAttendances).toHaveBeenCalledTimes(stage === "journal" ? 0 : 1);
      expect(invalidate).not.toHaveBeenCalled();
      expect(mocks.success).not.toHaveBeenCalled();
      expect(mocks.push).not.toHaveBeenCalled();
      expect((screen.getByLabelText("1교시") as HTMLTextAreaElement).value).toBe("  첫째  ");
      await waitFor(() =>
        expect(
          (screen.getByRole("button", { name: "수업 일지 제출하기" }) as HTMLButtonElement)
            .disabled,
        ).toBe(false),
      );
      submit();
      await waitFor(() =>
        expect(mocks.push).toHaveBeenCalledWith("/staff/class-management/class-journal/31"),
      );
      expect(mocks.createJournal).toHaveBeenCalledTimes(2);
      expect(mocks.createJournal.mock.calls[1][0]).toEqual(mocks.createJournal.mock.calls[0][0]);
      expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
    },
  );

  it("skips attendance and navigates to the list if the create response has no ID", async () => {
    mocks.createJournal.mockResolvedValue({});
    await openForm();
    enterNotes();
    submit();
    await waitFor(() =>
      expect(mocks.push).toHaveBeenCalledWith("/staff/class-management/class-journal"),
    );
    expect(mocks.updateStudentAttendances).not.toHaveBeenCalled();
    expect(mocks.checkOutTeacherAttendance).not.toHaveBeenCalled();
  });
});

it("reads attendance from the original ten-column positions across rows", async () => {
  mocks.getStudents.mockResolvedValue(
    Array.from({ length: 12 }, (_, index) => ({
      id: index === 2 ? undefined : 21 + index,
      name: index === 0 ? "학생 A" : "학생 " + index,
      classrooms: [{ id: 3 }],
    })),
  );
  await openForm();
  enterNotes();
  fireEvent.change(screen.getByLabelText("10번 학생 출석 상태"), { target: { value: "PRESENT" } });
  fireEvent.change(screen.getByLabelText("11번 학생 출석 상태"), { target: { value: "LATE" } });
  submit();
  await waitFor(() => expect(mocks.updateStudentAttendances).toHaveBeenCalled());
  const attendances = mocks.updateStudentAttendances.mock.calls[0][1].attendances;
  expect(attendances).toHaveLength(11);
  expect(attendances.slice(-3)).toEqual([
    { studentId: 30, status: "PRESENT" },
    { studentId: 31, status: "LATE" },
    { studentId: 32, status: "ABSENT" },
  ]);
});
