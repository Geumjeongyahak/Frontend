import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ExchangeForm from "@/app/staff/class-management/exchange-request/new/page";
import AbsenceForm from "@/components/staff/class-management/absence-request/AbsenceRequestForm";
import { queryKeys } from "@/lib/queryKeys";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  exchange: vi.fn(),
  absence: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@fsd/entities/requests/absence-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/absence-request")>()),
  createAbsenceRequest: mocks.absence,
}));
vi.mock("@fsd/entities/requests/lesson-exchange", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/lesson-exchange")>()),
  createLessonExchangeRequest: mocks.exchange,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/api/lessonExchange/lessonExchange.api", () => ({
  createLessonExchangeRequest: mocks.exchange,
}));
vi.mock("@/api/request/request.api", () => ({ createAbsenceRequest: mocks.absence }));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  getCurrentUser: mocks.user,
}));
vi.mock("@/api/user/user.api", () => ({
  getCurrentUser: async () => ({ name: "교원", teacherAssignments: [] }),
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.toastError } }));

let client: QueryClient;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ name: "교원", teacherAssignments: [] });
  vi.spyOn(window, "alert").mockImplementation(() => undefined);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function expectRefreshOrder(key: readonly unknown[], path: string) {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const remove = vi.spyOn(client, "removeQueries");
  return { invalidate, remove, key, path };
}

function assertRefreshOrder(check: ReturnType<typeof expectRefreshOrder>) {
  expect(check.invalidate).toHaveBeenCalledWith({ queryKey: check.key });
  expect(check.remove).toHaveBeenCalledWith({ queryKey: check.key });
  expect(mocks.push).toHaveBeenCalledWith(check.path);
  expect(mocks.refresh).toHaveBeenCalledOnce();
  expect(check.invalidate.mock.invocationCallOrder[0]).toBeLessThan(
    check.remove.mock.invocationCallOrder[0],
  );
  expect(check.remove.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.push.mock.invocationCallOrder[0],
  );
  expect(mocks.push.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.refresh.mock.invocationCallOrder[0],
  );
}

function fillText(reasonLabel: string) {
  fireEvent.change(screen.getByPlaceholderText("제목"), { target: { value: " 제목 입력 " } });
  fireEvent.change(screen.getByPlaceholderText(reasonLabel), { target: { value: " 사유 입력 " } });
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
}

it("validates exchange dates and retains inputs on failure before retrying with an earlier expiry", async () => {
  mocks.exchange.mockRejectedValueOnce(new Error("저장 실패")).mockResolvedValueOnce({});
  const check = expectRefreshOrder(
    queryKeys.requests.lessonExchangeList(),
    "/staff/class-management/exchange-request",
  );
  const { container } = render(
    <QueryClientProvider client={client}>
      <ExchangeForm />
    </QueryClientProvider>,
  );
  const dates = container.querySelectorAll<HTMLInputElement>('input[type="date"]');
  submit();
  expect(window.alert).toHaveBeenLastCalledWith("필수 입력값을 확인해주세요.");
  fillText("교환 신청 사유");
  submit();
  expect(window.alert).toHaveBeenLastCalledWith("수업 일자를 선택해 주세요.");
  fireEvent.change(dates[0], { target: { value: "2026-12-14" } });
  expect(screen.getByLabelText("만료일")).toHaveProperty("value", "26.12.14");
  fireEvent.change(dates[1], { target: { value: "2026-12-15" } });
  fireEvent.submit(dates[1].closest("form")!);
  expect(window.alert).toHaveBeenLastCalledWith("만료일은 수업 일자 이후로 선택할 수 없습니다.");
  expect(mocks.exchange).not.toHaveBeenCalled();
  fireEvent.change(dates[1], { target: { value: "2026-12-13" } });
  submit();
  await waitFor(() => expect(mocks.toastError).toHaveBeenCalledOnce());
  const body = {
    lessonDate: "2026-12-14",
    expiresDate: "2026-12-13",
    title: "제목 입력",
    content: "사유 입력",
  };
  expect(mocks.exchange.mock.calls[0][0]).toEqual(body);
  expect(screen.getByPlaceholderText("제목")).toHaveProperty("value", " 제목 입력 ");
  expect(screen.getByPlaceholderText("교환 신청 사유")).toHaveProperty("value", " 사유 입력 ");
  expect(screen.getByLabelText("만료일")).toHaveProperty("value", "26.12.13");
  expect(check.invalidate).not.toHaveBeenCalled();
  expect(check.remove).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole("button", { name: "작성 완료" })).toBeTruthy());
  submit();
  await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
  expect(mocks.exchange.mock.calls[1][0]).toEqual(body);
  assertRefreshOrder(check);
});

it("omits the exchange expiry when it equals the lesson date", async () => {
  mocks.exchange.mockResolvedValueOnce({});
  const { container } = render(
    <QueryClientProvider client={client}>
      <ExchangeForm />
    </QueryClientProvider>,
  );
  fillText("교환 신청 사유");
  fireEvent.change(container.querySelector('input[type="date"]')!, {
    target: { value: "2026-12-14" },
  });
  submit();
  await waitFor(() => expect(mocks.push).toHaveBeenCalledOnce());
  expect(mocks.exchange.mock.calls[0][0]).toEqual({
    lessonDate: "2026-12-14",
    title: "제목 입력",
    content: "사유 입력",
  });
});

it("requires an absence date and refreshes the list before navigating on success", async () => {
  mocks.absence.mockResolvedValueOnce({});
  const check = expectRefreshOrder(
    queryKeys.requests.absenceList(),
    "/staff/class-management/absence-request",
  );
  const { container } = render(
    <QueryClientProvider client={client}>
      <AbsenceForm />
    </QueryClientProvider>,
  );
  fillText("결강 신청 사유");
  submit();
  expect(window.alert).toHaveBeenLastCalledWith("필수 입력값을 확인해주세요.");
  expect(mocks.absence).not.toHaveBeenCalled();
  fireEvent.change(container.querySelector('input[type="date"]')!, {
    target: { value: "2026-12-14" },
  });
  expect(screen.getByLabelText("수업 일자")).toHaveProperty("value", "26.12.14");
  submit();
  await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
  expect(mocks.absence.mock.calls[0][0]).toEqual({
    lessonDate: "2026-12-14",
    title: "제목 입력",
    reason: "사유 입력",
  });
  assertRefreshOrder(check);
});

it("retains the absence form after failure and refreshes only on successful retry", async () => {
  mocks.absence.mockRejectedValueOnce(new Error("저장 실패")).mockResolvedValueOnce({});
  const check = expectRefreshOrder(
    queryKeys.requests.absenceList(),
    "/staff/class-management/absence-request",
  );
  const { container } = render(
    <QueryClientProvider client={client}>
      <AbsenceForm />
    </QueryClientProvider>,
  );
  fillText("결강 신청 사유");
  fireEvent.change(container.querySelector('input[type="date"]')!, {
    target: { value: "2026-12-14" },
  });
  submit();
  await waitFor(() => expect(mocks.toastError).toHaveBeenCalledOnce());
  expect(screen.getByPlaceholderText("제목")).toHaveProperty("value", " 제목 입력 ");
  expect(screen.getByPlaceholderText("결강 신청 사유")).toHaveProperty("value", " 사유 입력 ");
  expect(screen.getByLabelText("수업 일자")).toHaveProperty("value", "26.12.14");
  expect(check.invalidate).not.toHaveBeenCalled();
  expect(check.remove).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByRole("button", { name: "작성 완료" })).toBeTruthy());
  submit();
  await waitFor(() => expect(mocks.refresh).toHaveBeenCalledOnce());
  expect(mocks.absence.mock.calls[1][0]).toEqual(mocks.absence.mock.calls[0][0]);
  assertRefreshOrder(check);
});

it.each([
  ["교환", ExchangeForm],
  ["결강", AbsenceForm],
] as const)("%s 작성은 분반 이름을 정리하고 중복을 제거한다", async (_, Form) => {
  mocks.user.mockResolvedValue({
    name: "교원",
    teacherAssignments: [
      { classroomName: " 1반 " },
      { classroomName: "1반" },
      { classroomName: " " },
      { classroomName: "2반" },
    ],
  });
  render(
    <QueryClientProvider client={client}>
      <Form />
    </QueryClientProvider>,
  );
  const select = await screen.findByRole("combobox", { name: "반 이름" });
  expect(Array.from(select.querySelectorAll("option")).map((option) => option.value)).toEqual([
    "",
    "1반",
    "2반",
  ]);
  expect(screen.getByLabelText("작성자")).toHaveProperty("value", "교원");
});
