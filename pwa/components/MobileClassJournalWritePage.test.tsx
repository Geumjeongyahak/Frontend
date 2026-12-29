import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MobileClassJournalWritePage from "./MobileClassJournalWritePage";
import { getKstTodayIsoDate } from "@/utils/kstShortDate";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  createJournal: vi.fn(),
  updateJournal: vi.fn(),
  updateStudentAttendances: vi.fn(),
  checkOutTeacherAttendance: vi.fn(),
  getDailyScheduleDetailIfExists: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 7, name: "교사", residentRegistrationNumberPrefix: "900101" },
  }),
}));
vi.mock("react-toastify", () => ({
  toast: { success: mocks.success, error: mocks.error, info: vi.fn() },
}));
vi.mock("@/api/dailySchedule/dailySchedule.api", () => ({
  createJournal: mocks.createJournal,
  updateJournal: mocks.updateJournal,
  updateStudentAttendances: mocks.updateStudentAttendances,
  checkOutTeacherAttendance: mocks.checkOutTeacherAttendance,
  getDailyScheduleDetailIfExists: mocks.getDailyScheduleDetailIfExists,
}));
vi.mock("@/api/lesson/lesson.api", () => ({ getMyLessons: vi.fn() }));
vi.mock("@/api/subject/subject.api", () => ({ getMyAssignedSubjects: vi.fn() }));
vi.mock("@/api/student/student.api", () => ({ getStudents: vi.fn() }));
vi.mock("@/pwa/requests/components/MobileRequestShell", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

import { getMyLessons } from "@/api/lesson/lesson.api";
import { getMyAssignedSubjects } from "@/api/subject/subject.api";
import { getStudents } from "@/api/student/student.api";

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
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

async function renderPage(existingNote = "") {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <MobileClassJournalWritePage />
      </QueryClientProvider>,
    );
  });
  // A loaded textarea can precede the effects that initialize notes and attendance.
  await vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const field = container.querySelector<HTMLTextAreaElement>("#mobile-journal-lesson-1");
    expect(field?.value).toBe(existingNote);
    expect(field?.disabled).toBe(Boolean(existingNote));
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
