import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  assignSubjectTeacher,
  getSubjects,
  updateSubjectSchedule,
  copySubjects,
  type SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";
import { classroomQueryKeys } from "@fsd/entities/organization/classroom";
import { subjectQueryKeys } from "@fsd/entities/learning/subject";
import { userQueryKeys } from "@fsd/entities/organization/user";
import { AdminLessonScheduleTables } from "@fsd/widgets/admin/timetable-management";

vi.mock(import("@fsd/entities/learning/subject"), async (original) => ({
  ...(await original()),
  copySubjects: vi.fn(),
  getSubjects: vi.fn(),
  assignSubjectTeacher: vi.fn(),
  createSubject: vi.fn(),
  deleteSubject: vi.fn(),
  updateSubject: vi.fn(),
  updateSubjectSchedule: vi.fn(),
}));
vi.mock(import("@fsd/entities/organization/classroom"), async (original) => ({
  ...(await original()),
  getClassrooms: vi.fn(),
}));
vi.mock(import("@fsd/entities/organization/user"), async (original) => ({
  ...(await original()),
  getUsers: vi.fn(),
}));
vi.mock("react-toastify", () => ({ toast: { success: vi.fn() } }));

const subjects = [
  {
    id: 7,
    classroomId: 1,
    name: "국어",
    teacherName: "김교사",
    teacherId: 3,
    dayOfWeek: "MONDAY" as const,
    period: 1,
    startTime: "19:00",
    endTime: "20:00",
    startAt: "2026-11-01",
    endAt: "2026-12-31",
    isActive: true,
  },
];

let container: HTMLDivElement;
let root: Root;
let client: QueryClient;

function button(label: string) {
  const found = [...container.querySelectorAll<HTMLButtonElement>("button")].find(
    (element) =>
      element.getAttribute("aria-label") === label || element.textContent?.trim() === label,
  );
  expect(found, `button: ${label}`).toBeDefined();
  return found!;
}

async function click(label: string) {
  await act(async () => {
    button(label).click();
  });
}

async function changeInput(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function expectDialog(title: string) {
  const dialogs = container.querySelectorAll('[role="dialog"]');
  expect(dialogs).toHaveLength(1);
  const headingId = dialogs[0].getAttribute("aria-labelledby");
  expect(document.getElementById(headingId!)?.textContent).toBe(title);
  return dialogs[0];
}

async function flushMutation() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
}

async function setCopySourceCount(count: number) {
  const days = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"] as const;
  const classrooms = Array.from({ length: Math.ceil(count / 15) }, (_, index) => ({
    id: index + 1,
    name: `분반 ${index + 1}`,
    type: "WEEKDAY",
  }));
  const source: SubjectDetailResponseDto[] = Array.from({ length: count }, (_, index) => ({
    ...subjects[0],
    id: index + 1,
    classroomId: Math.floor(index / 15) + 1,
    dayOfWeek: days[Math.floor((index % 15) / 3)],
    period: (index % 3) + 1,
  }));
  vi.mocked(getSubjects).mockResolvedValue(source);
  await act(async () => {
    client.setQueryData(classroomQueryKeys.admin.classrooms(), { content: classrooms });
    client.setQueryData(subjectQueryKeys.admin.subjects(), source);
  });
}

async function openCopyDialog() {
  await click("시간표 설정");
  await click("시간표 복사");
  return expectDialog("시간표 복사");
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T12:00:00+09:00"));
  vi.clearAllMocks();
  window.localStorage.clear();
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData(classroomQueryKeys.admin.classrooms(), {
    content: [{ id: 1, name: "중등반", type: "WEEKDAY" }],
  });
  client.setQueryData(subjectQueryKeys.admin.subjects(), subjects);
  client.setQueryData(userQueryKeys.admin.activeAssignableTeachers(), { content: [] });
  vi.mocked(getSubjects).mockResolvedValue(subjects);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <AdminLessonScheduleTables />
      </QueryClientProvider>,
    );
  });
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  client.clear();
  container.remove();
  window.localStorage.clear();
  vi.useRealTimers();
});

describe("schedule settings", () => {
  it("returns from either detail dialog to the settings menu", async () => {
    await click("시간표 설정");
    await click("교시별 색상 설정");
    await click("이전");
    expectDialog("시간표 설정");
    await click("시간표 복사");
    expect(document.activeElement).toBe(button("이전"));
    expect(button("복사").textContent).toBe("복사");
    await click("이전");
    expectDialog("시간표 설정");
    await click("교시별 색상 설정");
    expectDialog("교시별 색상 설정");
  });

  it("persists period colors and preserves opening and cancelling a schedule cell", async () => {
    await click("시간표 설정");
    await click("교시별 색상 설정");
    await changeInput(
      container.querySelector<HTMLInputElement>('input[aria-label="1교시 색상"]')!,
      "#123456",
    );
    await click("적용");
    expect(JSON.parse(window.localStorage.getItem("adminLessonSchedulePeriodColors")!)["1"]).toBe(
      "#123456",
    );
    const cell = [...container.querySelectorAll<HTMLButtonElement>("button")].find((element) =>
      element.textContent?.includes("김교사"),
    )!;
    await act(async () => {
      cell.click();
    });
    const dialog = expectDialog("중등반 월요일 시간표");
    expect(
      [...dialog.querySelectorAll<HTMLInputElement>("input")].some(
        (input) => input.value === "국어",
      ),
    ).toBe(true);
    await click("취소");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain("김교사");
  });

  it("opens each detail dialog exclusively through settings and closes on Escape", async () => {
    expect(container.textContent).not.toContain("다음 달로 복사");
    expect(
      [...container.querySelectorAll("button")].some(
        (element) => element.textContent === "시간표 복사",
      ),
    ).toBe(false);
    await click("시간표 설정");
    expectDialog("시간표 설정");
    await click("교시별 색상 설정");
    expectDialog("교시별 색상 설정");
    expect(container.querySelectorAll('input[type="color"]')).toHaveLength(3);
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    await click("시간표 설정");
    await click("시간표 복사");
    expectDialog("시간표 복사");
    await click("취소");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });

  it("uses the selected month in the copy guidance and preserves month controls", async () => {
    expect(container.querySelector('[aria-label="이번 달로 돌아가기"]')).toBeNull();
    expect(button("시간표 설정").title).toBe("시간표 설정");
    await click("이전 달");
    expect(button("이번 달로 돌아가기").title).toBe("이번 달로 돌아가기");
    await click("시간표 설정");
    await click("시간표 복사");
    const dialog = expectDialog("시간표 복사");
    expect(dialog.textContent?.replace(/\s+/g, " ")).toContain(
      "2026년 11월 시간표를 담당 교원 배정과 함께 새로운 기간으로 복사합니다. 기존 시간표는 그대로 유지되며, 복사 대상 기간에 이미 등록된 시간표와 충돌하는 경우 전체 복사가 취소됩니다.",
    );
    await click("취소");
    await click("이번 달로 돌아가기");
    expect(container.querySelector('[aria-label="이번 달로 돌아가기"]')).toBeNull();
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("2026년 12월");
  });

  it("keeps a conflicting copy open with failure details and permits a successful retry", async () => {
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const config = { headers: new AxiosHeaders() };
    vi.mocked(copySubjects)
      .mockRejectedValueOnce(
        new AxiosError("Conflict", "ERR_BAD_REQUEST", config, null, {
          status: 409,
          statusText: "Conflict",
          config,
          headers: {},
          data: {
            message: "시간표 충돌",
            failures: [{ sourceSubjectId: 7, subjectName: "국어", reason: "기간이 겹칩니다." }],
          },
        }),
      )
      .mockResolvedValueOnce({ copiedCount: 1, subjects: [] });
    await click("시간표 설정");
    await click("시간표 복사");
    const dates = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
    await changeInput(dates[0], "2027-04-01");
    await changeInput(dates[1], "2027-04-30");
    await click("복사");
    await flushMutation();
    expect(copySubjects).toHaveBeenCalledWith({
      subjectIds: [7],
      startAt: "2027-04-01",
      endAt: "2027-04-30",
    });
    expectDialog("시간표 복사");
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("기간이 겹칩니다.");
    expect(container.querySelector('[role="alert"] li')?.textContent).toContain("국어");
    expect(container.querySelectorAll<HTMLInputElement>('input[type="date"]')[0].value).toBe(
      "2027-04-01",
    );
    expect(container.querySelectorAll<HTMLInputElement>('input[type="date"]')[1].value).toBe(
      "2027-04-30",
    );
    expect(invalidate).not.toHaveBeenCalled();
    await click("복사");
    await flushMutation();
    expect(copySubjects).toHaveBeenCalledTimes(2);
    expect(vi.mocked(copySubjects).mock.calls[1]).toEqual(vi.mocked(copySubjects).mock.calls[0]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: subjectQueryKeys.admin.subjects() });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("2027년 4월");
    expect(getSubjects).toHaveBeenCalled();
    invalidate.mockRestore();
  });

  it("preserves each period's dates and teacher when only its time changes", async () => {
    const initial = [
      { ...subjects[0], id: 7 },
      {
        ...subjects[0],
        id: 8,
        period: 2,
        name: "영어",
        teacherId: 5,
        teacherName: "박교사",
        startAt: "2026-12-01",
        startTime: "20:00",
        endTime: "21:00",
      },
    ];
    await act(async () => {
      client.setQueryData(subjectQueryKeys.admin.subjects(), initial);
    });
    const cell = [...container.querySelectorAll<HTMLButtonElement>("button")].find((element) =>
      element.textContent?.includes("김교사"),
    )!;
    await act(async () => cell.click());
    const dialog = expectDialog("중등반 월요일 시간표");
    const times = dialog.querySelectorAll<HTMLInputElement>('input[type="time"]');
    await changeInput(times[2], "20:15");
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await click("저장");
    await flushMutation();
    expect(updateSubjectSchedule).toHaveBeenCalledTimes(1);
    expect(updateSubjectSchedule).toHaveBeenCalledWith(
      { subjectId: 8 },
      {
        startAt: "2026-12-01",
        endAt: "2026-12-31",
        dayOfWeek: "MONDAY",
        startTime: "20:15:00",
        endTime: "21:00:00",
        period: 2,
      },
    );
    expect(assignSubjectTeacher).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: subjectQueryKeys.admin.subjects() });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    invalidate.mockRestore();
  });

  it("sends edited dates and teacher to each existing period", async () => {
    const initial = [
      { ...subjects[0], id: 7 },
      {
        ...subjects[0],
        id: 8,
        period: 2,
        name: "영어",
        teacherId: 5,
        startAt: "2026-12-01",
        startTime: "20:00",
        endTime: "21:00",
      },
    ];
    await act(async () => {
      client.setQueryData(subjectQueryKeys.admin.subjects(), initial);
      client.setQueryData(userQueryKeys.admin.activeAssignableTeachers(), {
        content: [{ id: 4, name: "이교사", role: "VOLUNTEER" }],
      });
    });
    const cell = [...container.querySelectorAll<HTMLButtonElement>("button")].find((element) =>
      element.textContent?.includes("김교사"),
    )!;
    await act(async () => cell.click());
    const dialog = expectDialog("중등반 월요일 시간표");
    const dates = dialog.querySelectorAll<HTMLInputElement>('input[type="date"]');
    await changeInput(dates[0], "2026-12-05");
    const select = dialog.querySelector<HTMLSelectElement>("select")!;
    await act(async () => {
      select.value = "4";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await click("저장");
    await flushMutation();
    expect(updateSubjectSchedule).toHaveBeenCalledTimes(2);
    expect(updateSubjectSchedule).toHaveBeenNthCalledWith(
      1,
      { subjectId: 7 },
      {
        startAt: "2026-12-05",
        endAt: "2026-12-31",
        dayOfWeek: "MONDAY",
        startTime: "19:00:00",
        endTime: "20:00:00",
        period: 1,
      },
    );
    expect(updateSubjectSchedule).toHaveBeenNthCalledWith(
      2,
      { subjectId: 8 },
      {
        startAt: "2026-12-05",
        endAt: "2026-12-31",
        dayOfWeek: "MONDAY",
        startTime: "20:00:00",
        endTime: "21:00:00",
        period: 2,
      },
    );
    expect(assignSubjectTeacher).toHaveBeenCalledTimes(2);
    expect(assignSubjectTeacher).toHaveBeenNthCalledWith(1, { subjectId: 7 }, { teacherId: 4 });
    expect(assignSubjectTeacher).toHaveBeenNthCalledWith(2, { subjectId: 8 }, { teacherId: 4 });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: subjectQueryKeys.admin.subjects() });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    invalidate.mockRestore();
  });

  it("retries only the remaining teacher assignment after a partial period save", async () => {
    const initial = [
      { ...subjects[0], id: 7, period: 1 },
      { ...subjects[0], id: 8, period: 2, name: "영어", startTime: "20:00", endTime: "21:00" },
    ];
    let saved = initial.map((s) => ({ ...s }));
    let failed = false;
    vi.mocked(getSubjects).mockImplementation(async () => saved);
    vi.mocked(assignSubjectTeacher).mockImplementation(async ({ subjectId }, { teacherId }) => {
      if (subjectId === 8 && !saved.some((s) => s.id === 8 && s.teacherId === 4)) {
        if (!failed) {
          failed = true;
          throw new Error("교사 배정 실패");
        }
      }
      saved = saved.map((s) => (s.id === subjectId ? { ...s, teacherId: teacherId ?? 0 } : s));
      return saved.find((s) => s.id === subjectId)!;
    });
    await act(async () => {
      client.setQueryData(subjectQueryKeys.admin.subjects(), initial);
      client.setQueryData(userQueryKeys.admin.activeAssignableTeachers(), {
        content: [{ id: 4, name: "이교사", role: "VOLUNTEER" }],
      });
    });
    const cell = [...container.querySelectorAll<HTMLButtonElement>("button")].find((element) =>
      element.textContent?.includes("김교사"),
    )!;
    await act(async () => cell.click());
    expectDialog("중등반 월요일 시간표");
    const select = container.querySelector<HTMLSelectElement>("select")!;
    await act(async () => {
      select.value = "4";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await click("저장");
    await flushMutation();
    expect(assignSubjectTeacher).toHaveBeenNthCalledWith(1, { subjectId: 7 }, { teacherId: 4 });
    expect(assignSubjectTeacher).toHaveBeenNthCalledWith(2, { subjectId: 8 }, { teacherId: 4 });
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "1교시는 저장됐고 2교시에서 멈췄습니다. 교사 배정 실패",
    );
    expectDialog("중등반 월요일 시간표");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: subjectQueryKeys.admin.subjects() });
    await click("저장");
    await flushMutation();
    expect(assignSubjectTeacher).toHaveBeenCalledTimes(3);
    expect(assignSubjectTeacher).toHaveBeenNthCalledWith(3, { subjectId: 8 }, { teacherId: 4 });
    expect(saved.map((s) => s.teacherId)).toEqual([4, 4]);
    expect(invalidate).toHaveBeenCalledTimes(2);
    expect(getSubjects).toHaveBeenCalledTimes(2);
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    invalidate.mockRestore();
  });

  it("copies 200 displayed periods and refreshes the subject cache", async () => {
    await setCopySourceCount(200);
    vi.mocked(copySubjects).mockResolvedValue({ copiedCount: 200, subjects: [] });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await openCopyDialog();
    await click("복사");
    await flushMutation();
    expect(copySubjects).toHaveBeenCalledTimes(1);
    expect(copySubjects).toHaveBeenCalledWith({
      subjectIds: Array.from({ length: 200 }, (_, index) => index + 1),
      startAt: "2027-01-01",
      endAt: "2027-01-31",
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: subjectQueryKeys.admin.subjects() });
    expect(getSubjects).toHaveBeenCalled();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    invalidate.mockRestore();
  });

  it("rejects 201 displayed periods before sending a copy request", async () => {
    await setCopySourceCount(201);
    await openCopyDialog();
    await click("복사");
    await flushMutation();
    expect(copySubjects).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "한 번에 200개까지 복사할 수 있습니다. 지금은 201개입니다.",
    );
    expectDialog("시간표 복사");
  });

  it("rejects missing and reversed dates without sending a request", async () => {
    await openCopyDialog();
    const dates = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
    await changeInput(dates[0], "");
    await click("복사");
    await flushMutation();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "새 기간을 입력해 주세요.",
    );
    await changeInput(dates[0], "2027-02-01");
    await changeInput(dates[1], "2027-01-31");
    await click("복사");
    await flushMutation();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain(
      "시작일은 종료일보다 늦을 수 없습니다.",
    );
    expect(copySubjects).not.toHaveBeenCalled();
    expectDialog("시간표 복사");
  });

  it("preserves the target after a general failure and invalidates only on retry success", async () => {
    vi.mocked(copySubjects)
      .mockRejectedValueOnce(new Error("서버 연결 실패"))
      .mockResolvedValueOnce({ copiedCount: 1, subjects: [] });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await openCopyDialog();
    const dates = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
    await changeInput(dates[0], "2027-04-01");
    await changeInput(dates[1], "2027-04-30");
    await click("복사");
    await flushMutation();
    expectDialog("시간표 복사");
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("서버 연결 실패");
    expect(container.querySelector('[role="alert"] li')).toBeNull();
    expect(dates[0].value).toBe("2027-04-01");
    expect(dates[1].value).toBe("2027-04-30");
    expect(invalidate).not.toHaveBeenCalled();
    await click("복사");
    await flushMutation();
    expect(copySubjects).toHaveBeenCalledTimes(2);
    expect(vi.mocked(copySubjects).mock.calls[1]).toEqual(vi.mocked(copySubjects).mock.calls[0]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: subjectQueryKeys.admin.subjects() });
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe("2027년 4월");
    invalidate.mockRestore();
  });
});
