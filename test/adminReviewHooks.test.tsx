import "./setup";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useAdminLessonExchangeRequests } from "@/components/admin/lesson-exchange/useAdminLessonExchangeRequests";
import { useAdminAbsenceRequests } from "@/components/admin/absence-requests/useAdminAbsenceRequests";

const api = vi.hoisted(() => ({
  exchangeList: vi.fn(),
  exchangeDetail: vi.fn(),
  exchangeApprove: vi.fn(),
  exchangeReject: vi.fn(),
  absenceList: vi.fn(),
  absenceApprove: vi.fn(),
  absenceReject: vi.fn(),
}));

vi.mock("@fsd/entities/requests/lesson-exchange", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/lesson-exchange")>()),
  getLessonExchangeRequests: api.exchangeList,
  getLessonExchangeRequestDetail: api.exchangeDetail,
  approveLessonExchangeRequest: api.exchangeApprove,
  rejectLessonExchangeRequest: api.exchangeReject,
}));
vi.mock("@fsd/entities/requests/absence-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/absence-request")>()),
  getAbsenceRequests: api.absenceList,
  approveAbsenceRequest: api.absenceApprove,
  rejectAbsenceRequest: api.absenceReject,
}));

const exchange = {
  id: 2,
  dailyScheduleId: 20,
  classroomName: "테스트반",
  requestedByName: "교원",
  title: "교환",
  status: "PENDING",
  createdAt: "2026-06-08T10:00:00",
};
const absence = { id: 3, title: "결강", status: "PENDING" as const };
let client: QueryClient;
let wrapper: ({ children }: { children: ReactNode }) => ReactNode;

beforeEach(() => {
  vi.resetAllMocks();
  api.exchangeList.mockResolvedValue({ content: [exchange], totalPages: 1 });
  api.exchangeDetail.mockResolvedValue({ id: 2, status: "PENDING" });
  api.absenceList.mockResolvedValue({ content: [absence], totalPages: 1 });
  api.exchangeApprove.mockResolvedValue({});
  api.exchangeReject.mockResolvedValue({});
  api.absenceApprove.mockResolvedValue({});
  api.absenceReject.mockResolvedValue({});
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  wrapper = ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

it("교환 목록과 선택 상세를 조회하고 승인·반려 후 둘만 갱신한다", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const { result } = renderHook(useAdminLessonExchangeRequests, { wrapper });
  await waitFor(() => expect(result.current.sortedRequests).toEqual([exchange]));
  expect(api.exchangeList).toHaveBeenCalledWith({ keyword: undefined, page: 0, size: 11 });
  expect(api.exchangeDetail).not.toHaveBeenCalled();
  act(() => result.current.selectLessonExchangeRequest(exchange));
  await waitFor(() =>
    expect(result.current.lessonExchangeDetailQuery.data?.status).toBe("PENDING"),
  );
  expect(api.exchangeDetail).toHaveBeenCalledWith({ requestId: 2 });
  act(() => result.current.setRejectNote("  사유  "));
  act(() => result.current.handleApprove());
  await waitFor(() => expect(result.current.rejectNote).toBe(""));
  expect(api.exchangeApprove).toHaveBeenCalledWith({ requestId: 2 });
  expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
    ["lesson-exchange-requests"],
    ["lesson-exchange-request", 2],
  ]);
  await waitFor(() => expect(result.current.isActionPending).toBe(false));
  act(() => result.current.setRejectNote("  반려 사유  "));
  act(() => result.current.handleReject());
  await waitFor(() => expect(result.current.rejectNote).toBe(""));
  expect(api.exchangeReject).toHaveBeenCalledWith({ requestId: 2 }, { note: "반려 사유" });
  expect(invalidate.mock.calls.slice(2).map(([filters]) => filters?.queryKey)).toEqual([
    ["lesson-exchange-requests"],
    ["lesson-exchange-request", 2],
  ]);
  await waitFor(() => expect(api.exchangeDetail.mock.calls.length).toBeGreaterThanOrEqual(3));
  expect(api.exchangeList.mock.calls.length).toBeGreaterThanOrEqual(3);
});

it("교환은 처리 불가 상세와 공백 사유를 차단하고 실패 시 사유를 유지한다", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  api.exchangeDetail.mockResolvedValueOnce({ id: 2, status: "APPROVED" });
  const { result } = renderHook(useAdminLessonExchangeRequests, { wrapper });
  await waitFor(() => expect(result.current.sortedRequests).toHaveLength(1));
  act(() => result.current.selectLessonExchangeRequest(exchange));
  await waitFor(() =>
    expect(result.current.lessonExchangeDetailQuery.data?.status).toBe("APPROVED"),
  );
  act(() => {
    result.current.handleApprove();
    result.current.handleReject();
  });
  expect(api.exchangeApprove).not.toHaveBeenCalled();
  expect(api.exchangeReject).not.toHaveBeenCalled();
  api.exchangeDetail.mockResolvedValue({ id: 2, status: "PENDING" });
  await act(async () => {
    await result.current.lessonExchangeDetailQuery.refetch();
  });
  act(() => result.current.setRejectNote("   "));
  act(() => result.current.handleReject());
  expect(api.exchangeReject).not.toHaveBeenCalled();
  let fail!: (error: Error) => void;
  api.exchangeReject.mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  act(() => result.current.setRejectNote("유지할 사유"));
  act(() => result.current.handleReject());
  await waitFor(() => expect(result.current.isActionPending).toBe(true));
  await act(async () => fail(new Error("반려 실패")));
  await waitFor(() => expect(result.current.isActionPending).toBe(false));
  expect(result.current.rejectNote).toBe("유지할 사유");
  expect(invalidate).not.toHaveBeenCalled();
  act(() => result.current.selectLessonExchangeRequest({ ...exchange, id: 4 }));
  expect(result.current.rejectNote).toBe("");
});

it("결강 승인·반려는 목록만 갱신하고 성공 시 사유를 초기화한다", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const { result } = renderHook(useAdminAbsenceRequests, { wrapper });
  await waitFor(() => expect(result.current.sortedRequests).toEqual([absence]));
  expect(api.absenceList).toHaveBeenCalledWith({ keyword: undefined, page: 0, size: 11 });
  act(() => result.current.selectAbsence(absence));
  act(() => result.current.setRejectNote("기존 사유"));
  act(() => result.current.handleApprove());
  await waitFor(() => expect(result.current.rejectNote).toBe(""));
  expect(api.absenceApprove).toHaveBeenCalledWith({ requestId: 3 });
  await waitFor(() => expect(result.current.isActionPending).toBe(false));
  act(() => result.current.setRejectNote("  결강 사유  "));
  act(() => result.current.handleReject());
  await waitFor(() => expect(result.current.rejectNote).toBe(""));
  expect(api.absenceReject).toHaveBeenCalledWith({ requestId: 3 }, { note: "결강 사유" });
  expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
    ["absence-requests"],
    ["absence-requests"],
  ]);
  await waitFor(() => expect(api.absenceList.mock.calls.length).toBeGreaterThanOrEqual(3));
});

it("결강 반려 실패는 처리 중을 해제하고 사유를 유지하며 검색 시 선택을 지운다", async () => {
  const invalidate = vi.spyOn(client, "invalidateQueries");
  let fail!: (error: Error) => void;
  api.absenceReject.mockReturnValueOnce(
    new Promise((_, reject) => {
      fail = reject;
    }),
  );
  const { result } = renderHook(useAdminAbsenceRequests, { wrapper });
  await waitFor(() => expect(result.current.sortedRequests).toHaveLength(1));
  act(() => result.current.selectAbsence(absence));
  act(() => result.current.setRejectNote("  "));
  act(() => result.current.handleReject());
  expect(api.absenceReject).not.toHaveBeenCalled();
  act(() => result.current.setRejectNote("사유 유지"));
  act(() => result.current.handleReject());
  await waitFor(() => expect(result.current.isActionPending).toBe(true));
  await act(async () => fail(new Error("실패")));
  await waitFor(() => expect(result.current.isActionPending).toBe(false));
  expect(result.current.rejectNote).toBe("사유 유지");
  expect(invalidate).not.toHaveBeenCalled();
  act(() => result.current.handleKeywordInputChange("검색"));
  expect(result.current.selectedAbsenceId).toBeNull();
  expect(result.current.rejectNote).toBe("");
});
