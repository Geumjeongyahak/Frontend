import "./setup";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MobileClassRequestsPage from "@fsd/_app/routes/mobile-class-requests";
import MobileExchangeProposalsPage from "@fsd/_app/routes/mobile-exchange-proposals";
import ProposalRoute from "@/app/(public)/requests/class/[requestId]/proposals/page";
import type { ReactNode } from "react";
import { userQueryKeys } from "@fsd/entities/organization/user";

const api = vi.hoisted(() => ({
  user: vi.fn(),
  exchangeList: vi.fn(),
  exchangeDetail: vi.fn(),
  exchangeCreate: vi.fn(),
  absenceList: vi.fn(),
  absenceDetail: vi.fn(),
  absenceCreate: vi.fn(),
  proposals: vi.fn(),
  proposalCreate: vi.fn(),
  proposalUpdate: vi.fn(),
  proposalWithdraw: vi.fn(),
  proposalAccept: vi.fn(),
  notFound: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
const session = vi.hoisted(() => ({
  status: "authenticated",
  user: { id: 10, name: "교원", teacherAssignments: [] },
  refreshSession: vi.fn(),
}));
vi.mock("@fsd/entities/requests/absence-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/absence-request")>()),
  getAbsenceRequests: api.absenceList,
  getAbsenceRequestDetail: api.absenceDetail,
  createAbsenceRequest: api.absenceCreate,
}));
vi.mock("@fsd/entities/requests/lesson-exchange", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/lesson-exchange")>()),
  getLessonExchangeRequests: api.exchangeList,
  getLessonExchangeRequestDetail: api.exchangeDetail,
  createLessonExchangeRequest: api.exchangeCreate,
  getLessonExchangeProposals: api.proposals,
  createLessonExchangeProposal: api.proposalCreate,
  updateLessonExchangeProposal: api.proposalUpdate,
  withdrawLessonExchangeProposal: api.proposalWithdraw,
  acceptLessonExchangeProposal: api.proposalAccept,
}));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  getCurrentUser: api.user,
}));
vi.mock("@fsd/_app/session", () => ({ useAuthSession: () => session }));
vi.mock("react-toastify", () => ({ toast: { success: api.success, error: api.error } }));
vi.mock("next/navigation", () => ({ notFound: api.notFound }));
vi.mock("@fsd/shared/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/shared/ui")>()),
  MobileRequestShell: ({
    title,
    action,
    children,
  }: {
    title: string;
    action?: ReactNode;
    children: ReactNode;
  }) => (
    <main>
      <h1>{title}</h1>
      {action}
      {children}
    </main>
  ),
}));

const exchange = {
  id: 21,
  title: "교환 제목",
  status: "APPROVED",
  requestedById: 10,
  requestedByName: "교원",
  classroomName: "1반",
  content: "교환 상세",
  lessonDate: "2026-06-12",
};
const absence = {
  id: 31,
  title: "결강 제목",
  status: "PENDING",
  requestedById: 10,
  reason: "결강 상세",
};
const proposal = {
  id: 41,
  proposedById: 10,
  proposedByName: "교원",
  status: "ACTIVE",
  content: "제안 내용",
  lessonDate: "2026-06-12",
};
let client: QueryClient;
function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
beforeEach(() => {
  vi.resetAllMocks();
  api.user.mockResolvedValue(session.user);
  api.exchangeList.mockResolvedValue({ content: [exchange], totalPages: 1, totalElements: 1 });
  api.exchangeDetail.mockResolvedValue(exchange);
  api.absenceList.mockResolvedValue({ content: [absence], totalPages: 1, totalElements: 1 });
  api.absenceDetail.mockResolvedValue(absence);
  api.exchangeCreate.mockResolvedValue({ id: 21 });
  api.absenceCreate.mockResolvedValue({ id: 31 });
  api.proposals.mockResolvedValue([proposal]);
  api.proposalCreate.mockResolvedValue({});
  api.proposalUpdate.mockResolvedValue({});
  api.proposalWithdraw.mockResolvedValue({});
  api.proposalAccept.mockResolvedValue({});
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function change(element: HTMLElement, value: string) {
  fireEvent.change(element, { target: { value } });
}
function changeDate(container: HTMLElement, value: string) {
  const input = container.querySelector<HTMLInputElement>('input[type="date"]');
  if (!input) throw new Error("날짜 입력 없음");
  change(input, value);
}

it("교환과 결강 탭에서 선택 상세를 전환하고 승인된 교환의 제안 링크를 표시한다", async () => {
  render(<MobileClassRequestsPage />, { wrapper: Wrapper });
  fireEvent.click(await screen.findByRole("button", { name: /교환 제목/ }));
  expect(await screen.findByText("교환 상세")).toBeTruthy();
  expect(screen.getByRole("link", { name: "교환 제안 내역" }).getAttribute("href")).toBe(
    "/requests/class/21/proposals",
  );
  fireEvent.click(screen.getByRole("button", { name: "결강 신청" }));
  expect(screen.queryByText("교환 상세")).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: /결강 제목/ }));
  expect(await screen.findByText("결강 상세")).toBeTruthy();
  expect(api.absenceDetail).toHaveBeenCalledWith({ requestId: 31 });
  fireEvent.click(screen.getByRole("button", { name: "교환 신청" }));
  expect(screen.queryByText("결강 상세")).toBeNull();
});

it("교환·결강 작성 실패와 닫기 후 입력을 유지하고 성공 시 초기화한다", async () => {
  const { container } = render(<MobileClassRequestsPage />, { wrapper: Wrapper });
  await screen.findByRole("button", { name: /교환 제목/ });
  fireEvent.click(screen.getByRole("button", { name: "작성" }));
  change(screen.getByLabelText("제목"), "교환 입력");
  changeDate(container, "2026-06-12");
  change(screen.getByLabelText("교환 사유"), "교환 이유");
  api.exchangeCreate.mockRejectedValueOnce(new Error("실패"));
  fireEvent.click(screen.getByRole("button", { name: "교환 신청서 제출" }));
  await waitFor(() => expect(api.error).toHaveBeenCalled());
  expect((screen.getByLabelText("제목") as HTMLInputElement).value).toBe("교환 입력");
  fireEvent.click(screen.getByRole("button", { name: "닫기" }));
  fireEvent.click(screen.getByRole("button", { name: "작성" }));
  expect((screen.getByLabelText("교환 사유") as HTMLTextAreaElement).value).toBe("교환 이유");
  fireEvent.click(screen.getByRole("button", { name: "교환 신청서 제출" }));
  await waitFor(() => expect(screen.queryByText("새 교환 신청서")).toBeNull());
  expect(api.exchangeCreate).toHaveBeenLastCalledWith(
    expect.objectContaining({ title: "교환 입력", lessonDate: "2026-06-12", content: "교환 이유" }),
    expect.anything(),
  );
  fireEvent.click(screen.getByRole("button", { name: "결강 신청" }));
  fireEvent.click(screen.getByRole("button", { name: "작성" }));
  change(screen.getByLabelText("제목"), "결강 입력");
  changeDate(container, "2026-06-13");
  change(screen.getByLabelText("결강 사유"), "결강 이유");
  api.absenceCreate.mockRejectedValueOnce(new Error("실패"));
  fireEvent.click(screen.getByRole("button", { name: "결강 신청서 제출" }));
  await waitFor(() => expect(api.error).toHaveBeenCalledTimes(2));
  expect((screen.getByLabelText("결강 사유") as HTMLTextAreaElement).value).toBe("결강 이유");
  fireEvent.click(screen.getByRole("button", { name: "결강 신청서 제출" }));
  await waitFor(() => expect(screen.queryByText("새 결강 신청서")).toBeNull());
  expect(api.absenceCreate).toHaveBeenLastCalledWith(
    { title: "결강 입력", lessonDate: "2026-06-13", reason: "결강 이유" },
    expect.anything(),
  );
});

it("제안 작성자는 자신의 제안을 수정·취소하고 실패 시 입력을 유지한다", async () => {
  api.exchangeDetail.mockResolvedValue({ ...exchange, requestedById: 99 });
  render(<MobileExchangeProposalsPage requestId={21} />, { wrapper: Wrapper });
  await screen.findByText("제안 내용");
  expect(screen.getByRole("heading", { name: "교환 제안하기", level: 2 })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  change(
    screen.getByLabelText("내용", { selector: "textarea[id^=mobile-edit-proposal-content]" }),
    "수정 입력",
  );
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(screen.getByText("제안 내용")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  change(
    screen.getByLabelText("내용", { selector: "textarea[id^=mobile-edit-proposal-content]" }),
    "수정 입력",
  );
  api.proposalUpdate.mockRejectedValueOnce(new Error("실패"));
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  await waitFor(() => expect(api.error).toHaveBeenCalled());
  expect(
    (
      screen.getByLabelText("내용", {
        selector: "textarea[id^=mobile-edit-proposal-content]",
      }) as HTMLTextAreaElement
    ).value,
  ).toBe("수정 입력");
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  await waitFor(() =>
    expect(api.proposalUpdate).toHaveBeenLastCalledWith(
      { requestId: 21, proposalId: 41 },
      { content: "수정 입력", lessonDate: "2026-06-12" },
    ),
  );
  await waitFor(() => expect(screen.queryByRole("button", { name: "취소" })).toBeNull());
  change(screen.getByPlaceholderText("교환 제안 내용을 입력해 주세요."), " 새 제안 ");
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() =>
    expect(api.proposalCreate).toHaveBeenCalledWith({ requestId: 21 }, { content: "새 제안" }),
  );
});

it("신청자만 활성 제안을 수락하며 타인 제안은 수정할 수 없다", async () => {
  api.proposals.mockResolvedValue([{ ...proposal, proposedById: 99 }]);
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(<MobileExchangeProposalsPage requestId={21} />, { wrapper: Wrapper });
  const accept = await screen.findByRole("button", { name: "교환 제안 승낙" });
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  expect(screen.queryByText("교환 제안하기")).toBeNull();
  fireEvent.click(accept);
  expect(api.proposalAccept).not.toHaveBeenCalled();
  fireEvent.click(accept);
  await waitFor(() =>
    expect(api.proposalAccept).toHaveBeenCalledWith({ requestId: 21, proposalId: 41 }),
  );
  await waitFor(() => expect(api.success).toHaveBeenCalled());
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(invalidate.mock.calls.map(([filter]) => filter?.queryKey)).toEqual([
    ["lesson-exchange-request", 21],
    ["lesson-exchange-request-proposals", 21],
    ["lesson-exchange-requests"],
  ]);
});

it("잘못된 제안 경로 ID는 notFound로 처리한다", async () => {
  api.notFound.mockImplementation(() => {
    throw new Error("not found");
  });
  for (const requestId of ["invalid", "0", "-1", "1.5"]) {
    await expect(ProposalRoute({ params: Promise.resolve({ requestId }) })).rejects.toThrow(
      "not found",
    );
  }
  const page = await ProposalRoute({ params: Promise.resolve({ requestId: "21" }) });
  expect(page.props.requestId).toBe(21);
  expect(api.exchangeDetail).not.toHaveBeenCalled();
});

it("제안 작성 실패는 입력을 유지하고 삭제 취소는 요청하지 않는다", async () => {
  api.exchangeDetail.mockResolvedValue({ ...exchange, requestedById: 99 });
  api.proposalCreate.mockRejectedValueOnce(new Error("실패"));
  const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<MobileExchangeProposalsPage requestId={21} />, { wrapper: Wrapper });
  await screen.findByText("제안 내용");
  change(screen.getByPlaceholderText("교환 제안 내용을 입력해 주세요."), "작성 중");
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(api.error).toHaveBeenCalled());
  expect(
    (screen.getByPlaceholderText("교환 제안 내용을 입력해 주세요.") as HTMLTextAreaElement).value,
  ).toBe("작성 중");
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  expect(api.proposalWithdraw).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  await waitFor(() =>
    expect(api.proposalWithdraw).toHaveBeenCalledWith({ requestId: 21, proposalId: 41 }),
  );
  expect(confirm).toHaveBeenCalledTimes(2);
});

it("미인증 사용자는 목록과 제안을 조회하거나 작성할 수 없다", () => {
  session.status = "unauthenticated";
  try {
    const { unmount } = render(<MobileClassRequestsPage />, { wrapper: Wrapper });
    expect(screen.getByText("로그인이 필요한 메뉴입니다.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "작성" }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    render(<MobileExchangeProposalsPage requestId={21} />, { wrapper: Wrapper });
    expect(screen.getByText("로그인이 필요한 메뉴입니다.")).toBeTruthy();
    expect(api.exchangeDetail).not.toHaveBeenCalled();
    expect(api.proposals).not.toHaveBeenCalled();
    expect(api.exchangeList).not.toHaveBeenCalled();
  } finally {
    session.status = "authenticated";
  }
});

it("신청 기본 분반은 늦게 조회되어도 채우고 목록이 바뀌어도 선택을 유지한다", async () => {
  const assignments = (names: string[]) => ({
    ...session.user,
    teacherAssignments: names.map((classroomName) => ({ classroomName })),
  });
  api.user.mockResolvedValue(assignments(["1반", "2반"]));
  render(<MobileClassRequestsPage />, { wrapper: Wrapper });
  await screen.findByRole("button", { name: /교환 제목/ });
  fireEvent.click(screen.getByRole("button", { name: "작성" }));
  const select = (await screen.findByLabelText("반 이름")) as HTMLSelectElement;
  await waitFor(() => expect(select.value).toBe("1반"));
  change(select, "2반");
  const key = [...userQueryKeys.user.me(), "class-request-mobile"];
  act(() => client.setQueryData(key, assignments(["1반", "3반"])));
  await waitFor(() => expect(screen.queryByRole("option", { name: "2반" })).toBeNull());
  act(() => client.setQueryData(key, assignments(["1반", "2반"])));
  await waitFor(() => expect(select.value).toBe("2반"));
  fireEvent.click(screen.getByRole("button", { name: "결강 신청" }));
  expect((screen.getByLabelText("반 이름") as HTMLSelectElement).value).toBe("1반");
});

it("제안 기본 분반과 선택은 조회된 분반이 바뀌어도 기존 값을 유지한다", async () => {
  const assignments = (names: string[]) => ({
    ...session.user,
    teacherAssignments: names.map((classroomName) => ({ classroomName })),
  });
  api.user.mockResolvedValue(assignments(["1반", "2반"]));
  api.exchangeDetail.mockResolvedValue({ ...exchange, requestedById: 99 });
  render(<MobileExchangeProposalsPage requestId={21} />, { wrapper: Wrapper });
  const select = (await screen.findByRole("combobox")) as HTMLSelectElement;
  await waitFor(() => expect(select.value).toBe("1반"));
  change(select, "2반");
  const key = [...userQueryKeys.user.me(), "exchange-proposal-mobile", 21];
  act(() => client.setQueryData(key, assignments(["1반", "3반"])));
  await waitFor(() => expect(screen.queryByRole("option", { name: "2반" })).toBeNull());
  act(() => client.setQueryData(key, assignments(["1반", "2반"])));
  await waitFor(() => expect(select.value).toBe("2반"));
});

it("제안 상세의 반 이름이 먼저 도착하면 나중에 조회된 담당 분반보다 기본값을 유지한다", async () => {
  api.exchangeDetail.mockResolvedValue({ ...exchange, requestedById: 99 });
  render(<MobileExchangeProposalsPage requestId={21} />, { wrapper: Wrapper });
  await screen.findByDisplayValue("1반");
  const key = [...userQueryKeys.user.me(), "exchange-proposal-mobile", 21];
  act(() =>
    client.setQueryData(key, {
      ...session.user,
      teacherAssignments: [{ classroomName: "2반" }, { classroomName: "1반" }],
    }),
  );
  const select = (await screen.findByRole("combobox")) as HTMLSelectElement;
  expect(select.value).toBe("1반");
});
