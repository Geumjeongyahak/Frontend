import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ClassJournalDetailPageClient from "@/components/staff/class-management/class-journal/ClassJournalDetailPageClient";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  update: vi.fn(),
  attendance: vi.fn(),
  remove: vi.fn(),
  checkout: vi.fn(),
  push: vi.fn(),
  role: "TEACHER",
  userId: 7,
  status: "authenticated",
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: mocks.status, user: { id: mocks.userId, role: mocks.role } }),
}));
vi.mock("@fsd/entities/learning/daily-schedule", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/daily-schedule")>()),
  getDailySchedule: mocks.get,
  updateJournal: mocks.update,
  updateStudentAttendances: mocks.attendance,
  deleteJournal: mocks.remove,
  checkOutTeacherAttendance: mocks.checkout,
}));

const schedule = {
  dailyScheduleId: 31,
  teacherId: 7,
  teacherName: "교원",
  lessonDate: "2026-12-14",
  classroomName: "장미반",
  personalInfoConsent: true,
  residentRegistrationNumberPrefix: "900101",
  lessons: [
    { lessonId: 12, period: 2, note: "둘째 내용" },
    { lessonId: 11, period: 1, note: "첫째 내용" },
  ],
  studentAttendances: [{ studentId: 21, studentName: "학생", status: "PRESENT" }],
};

let client: QueryClient;
let alert: ReturnType<typeof vi.spyOn>;
let confirm: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.role = "TEACHER";
  mocks.userId = 7;
  mocks.status = "authenticated";
  mocks.get.mockResolvedValue(schedule);
  mocks.update.mockResolvedValue(schedule);
  mocks.attendance.mockResolvedValue(schedule);
  mocks.remove.mockResolvedValue(undefined);
  alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function open(id = 31) {
  return render(
    <QueryClientProvider client={client}>
      <ClassJournalDetailPageClient dailyScheduleId={id} />
    </QueryClientProvider>,
  );
}

async function edit() {
  fireEvent.click(await screen.findByRole("button", { name: "수정" }));
  const notes = screen.getAllByRole("textbox");
  fireEvent.change(notes[0], { target: { value: "수정 내용" } });
  fireEvent.change(screen.getByRole("combobox", { name: "1번 학생 출석 상태" }), {
    target: { value: "LATE" },
  });
}

it("does not fetch an invalid ID or offer management controls", async () => {
  open(0);
  await waitFor(() => expect(screen.getByRole("link", { name: "목록" })).toBeTruthy());
  expect(mocks.get).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
});

it("hides controls from a different teacher and permits an admin", async () => {
  mocks.userId = 8;
  const view = open();
  await screen.findByText("첫째 내용");
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  mocks.role = "ADMIN";
  view.rerender(
    <QueryClientProvider client={client}>
      <ClassJournalDetailPageClient dailyScheduleId={31} />
    </QueryClientProvider>,
  );
  expect(screen.getByRole("button", { name: "수정" })).toBeTruthy();
});

it("saves ordered journal notes before attendance and invalidates detail and list", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  open();
  await edit();
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("수업 일지가 수정되었습니다."));
  expect(mocks.update).toHaveBeenCalledWith(
    { dailyScheduleId: 31 },
    {
      personalInfoConsent: true,
      residentRegistrationNumberPrefix: "900101",
      lessonJournals: [
        { lessonId: 11, note: "수정 내용" },
        { lessonId: 12, note: "둘째 내용" },
      ],
    },
  );
  expect(mocks.attendance).toHaveBeenCalledWith(
    { dailyScheduleId: 31 },
    { attendances: [{ studentId: 21, status: "LATE" }] },
  );
  expect(mocks.update.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.attendance.mock.invocationCallOrder[0],
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["daily-schedules", "detail", 31] });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["daily-schedules", "list"] });
  expect(mocks.checkout).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "수정" })).toBeTruthy();
});

it("retains edits after attendance failure and allows retry without checkout", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  mocks.attendance.mockRejectedValueOnce(new Error("출석 저장 실패"));
  open();
  await edit();
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("출석 저장 실패"));
  expect((screen.getAllByRole("textbox")[0] as HTMLTextAreaElement).value).toBe("수정 내용");
  expect(
    (screen.getByRole("combobox", { name: "1번 학생 출석 상태" }) as HTMLSelectElement).value,
  ).toBe("LATE");
  expect(invalidate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("수업 일지가 수정되었습니다."));
  expect(mocks.update).toHaveBeenCalledTimes(2);
  expect(mocks.attendance).toHaveBeenCalledTimes(2);
  expect(mocks.checkout).not.toHaveBeenCalled();
});

it("cancels deletion, then confirms and returns to the list after invalidation", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  confirm.mockReturnValueOnce(false).mockReturnValue(true);
  open();
  const button = await screen.findByRole("button", { name: "삭제" });
  fireEvent.click(button);
  expect(mocks.remove).not.toHaveBeenCalled();
  fireEvent.click(button);
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/staff/class-management/class-journal"),
  );
  expect(mocks.remove).toHaveBeenCalledWith({ dailyScheduleId: 31 });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["daily-schedules", "list"] });
  expect(alert).toHaveBeenCalledWith("수업 일지가 삭제되었습니다.");
  expect(mocks.checkout).not.toHaveBeenCalled();
});

it("keeps the form and skips attendance when the journal update fails", async () => {
  mocks.update.mockRejectedValueOnce(new Error("일지 저장 실패"));
  open();
  await edit();
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("일지 저장 실패"));
  expect(mocks.attendance).not.toHaveBeenCalled();
  expect(mocks.checkout).not.toHaveBeenCalled();
  expect((screen.getAllByRole("textbox")[0] as HTMLTextAreaElement).value).toBe("수정 내용");
});

it("keeps the detail open when deletion fails", async () => {
  mocks.remove.mockRejectedValueOnce(new Error("삭제 실패"));
  const invalidate = vi.spyOn(client, "invalidateQueries");
  open();
  fireEvent.click(await screen.findByRole("button", { name: "삭제" }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("삭제 실패"));
  expect(mocks.push).not.toHaveBeenCalled();
  expect(invalidate).not.toHaveBeenCalled();
  expect(mocks.checkout).not.toHaveBeenCalled();
});

it("preserves attendance beyond the ten editable slots and skips missing IDs in place", async () => {
  mocks.get.mockResolvedValue({
    ...schedule,
    studentAttendances: Array.from({ length: 13 }, (_, index) => ({
      studentId: index === 1 ? undefined : index === 12 ? 21 : 21 + index,
      studentName: "학생 " + index,
      status: index === 10 ? "LATE" : index === 11 ? undefined : "PRESENT",
    })),
  });
  open();
  await edit();
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(alert).toHaveBeenCalledWith("수업 일지가 수정되었습니다."));
  expect(mocks.attendance).toHaveBeenCalledWith(
    { dailyScheduleId: 31 },
    {
      attendances: [
        { studentId: 21, status: "LATE" },
        ...Array.from({ length: 8 }, (_, index) => ({ studentId: 23 + index, status: "PRESENT" })),
        { studentId: 31, status: "LATE" },
        { studentId: 32, status: "ABSENT" },
        { studentId: 21, status: "PRESENT" },
      ],
    },
  );
});
