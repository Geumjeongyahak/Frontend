import { act, render, renderHook, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/queryKeys";
import { useExchangePostPage } from "./useExchangePostPage";
import ExchangePostPage from "./page";

const mocks = vi.hoisted(() => ({
  postId: "12",
  detail: vi.fn(),
  proposals: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  accept: vi.fn(),
  error: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ postId: mocks.postId }),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 7, name: "신청자", teacherAssignments: [] },
  }),
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.error } }));
vi.mock("@/api/lessonExchange/lessonExchange.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/lessonExchange/lessonExchange.api")>()),
  getLessonExchangeRequestDetail: mocks.detail,
  getLessonExchangeProposals: mocks.proposals,
  createLessonExchangeProposal: mocks.create,
  updateLessonExchangeRequest: mocks.update,
  acceptLessonExchangeProposal: mocks.accept,
}));

let client: QueryClient;
let alert: ReturnType<typeof vi.spyOn>;
let confirm: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.resetAllMocks();
  mocks.postId = "12";
  mocks.detail.mockResolvedValue({
    id: 12,
    title: "신청 제목",
    content: "신청 사유",
    lessonDate: "2026-12-14",
    expiresAt: "2026-12-13T12:00:00",
    requestedById: 7,
    requestedByName: "신청자",
    status: "PENDING",
  });
  mocks.proposals.mockResolvedValue([]);
  mocks.create.mockResolvedValue({});
  mocks.update.mockResolvedValue({});
  mocks.accept.mockResolvedValue({});
  alert = vi.spyOn(window, "alert").mockImplementation(() => {});
  confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
});

afterEach(() => {
  client.clear();
  vi.restoreAllMocks();
});

function openHook() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useExchangePostPage(), { wrapper });
}

describe("exchange detail forms", () => {
  it("resets the edit form from the request on every re-entry and keeps proposal values separate", async () => {
    const { result } = openHook();
    await waitFor(() => expect(result.current.canEdit).toBe(true));
    act(() => {
      result.current.startEdit();
    });
    expect(result.current.editForm.getValues()).toEqual({
      title: "신청 제목",
      lessonDate: "2026-12-14",
      content: "신청 사유",
      expiresDate: "2026-12-13",
    });
    act(() => {
      result.current.editForm.setValue("title", "취소할 제목");
      result.current.proposalForm.setValue("content", "별도 제안");
      result.current.cancelEdit();
    });
    expect(result.current.isEditing).toBe(false);
    act(() => result.current.startEdit());
    expect(result.current.editForm.getValues("title")).toBe("신청 제목");
    expect(result.current.proposalForm.getValues("content")).toBe("별도 제안");
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("keeps proposal input on failure and resets only the proposal form after success", async () => {
    const { result } = openHook();
    await waitFor(() => expect(result.current.request?.id).toBe(12));
    const invalidate = vi.spyOn(client, "invalidateQueries");
    mocks.create.mockRejectedValueOnce(new Error("저장 실패"));
    act(() => {
      result.current.editForm.setValue("title", "편집 중 제목");
      result.current.proposalForm.setValue("lessonDate", "26.12.15");
      result.current.proposalForm.setValue("content", "  제안 내용  ");
    });
    await act(async () => result.current.submitProposal());
    await waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.create).toHaveBeenCalledWith(
      { requestId: 12 },
      { lessonDate: "2026-12-15", content: "제안 내용" },
    );
    expect(result.current.proposalForm.getValues("content")).toBe("  제안 내용  ");
    expect(invalidate).not.toHaveBeenCalled();

    await act(async () => result.current.submitProposal());
    await waitFor(() => expect(alert).toHaveBeenCalledWith("교환 제안이 등록되었습니다."));
    expect(result.current.proposalForm.getValues()).toEqual({
      className: "",
      lessonDate: "",
      content: "",
    });
    expect(result.current.editForm.getValues("title")).toBe("편집 중 제목");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.requests.lessonExchangeProposals(12),
    });
  });

  it("validates and saves the request without changing the proposal form", async () => {
    const { result } = openHook();
    await waitFor(() => expect(result.current.canEdit).toBe(true));
    act(() => result.current.startEdit());
    act(() => {
      result.current.editForm.setValue("title", "  ");
      result.current.proposalForm.setValue("content", "남길 제안");
    });
    await act(async () => result.current.saveEdit());
    expect(alert).toHaveBeenCalledWith("제목을 입력해 주세요.");
    expect(mocks.update).not.toHaveBeenCalled();
    act(() => result.current.editForm.setValue("title", "  수정 제목  "));
    await act(async () => result.current.saveEdit());
    await waitFor(() => expect(result.current.isEditing).toBe(false));
    expect(mocks.update).toHaveBeenCalledWith(
      { requestId: 12 },
      {
        title: "수정 제목",
        content: "신청 사유",
        lessonDate: "2026-12-14",
        expiresDate: "2026-12-13",
      },
    );
    expect(result.current.proposalForm.getValues("content")).toBe("남길 제안");
  });

  it("confirms acceptance and invalidates detail, proposals, then list", async () => {
    mocks.detail.mockResolvedValue({
      id: 12,
      requestedById: 7,
      requestedByName: "신청자",
      status: "COMPLETED",
    });
    const { result } = openHook();
    await waitFor(() => expect(result.current.canChangeExchangeTarget).toBe(true));
    const invalidate = vi.spyOn(client, "invalidateQueries");
    act(() => result.current.changeExchangeTarget());
    expect(result.current.canAcceptProposal).toBe(true);
    confirm.mockReturnValueOnce(false);
    act(() => result.current.acceptProposal(101));
    expect(mocks.accept).not.toHaveBeenCalled();
    act(() => result.current.acceptProposal(101));
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(3));
    expect(mocks.accept).toHaveBeenCalledWith({ requestId: 12, proposalId: 101 });
    expect(invalidate.mock.calls.map(([options]) => options?.queryKey)).toEqual([
      queryKeys.requests.lessonExchangeDetail(12),
      queryKeys.requests.lessonExchangeProposals(12),
      queryKeys.requests.lessonExchangeList(),
    ]);
    await waitFor(() => expect(result.current.canChangeExchangeTarget).toBe(true));
  });

  it("disables invalid request queries and rejects invalid proposal IDs", async () => {
    mocks.postId = "bad";
    const { result } = openHook();
    expect(result.current.isValidPostId).toBe(false);
    act(() => {
      for (const id of [0, -1, 1.5, NaN]) result.current.acceptProposal(id);
      result.current.startEdit();
      result.current.deleteRequest();
    });
    expect(mocks.detail).not.toHaveBeenCalled();
    expect(mocks.proposals).not.toHaveBeenCalled();
    expect(mocks.accept).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith("신청 정보를 불러온 뒤 수정할 수 있습니다.");
  });

  it("does not expose proposal or acceptance controls on the invalid-ID detail screen", () => {
    mocks.postId = "bad";
    render(
      <QueryClientProvider client={client}>
        <ExchangePostPage />
      </QueryClientProvider>,
    );
    expect(screen.queryByRole("button", { name: "작성 완료" })).toBeNull();
    expect(screen.queryByText("제안 수락하기")).toBeNull();
    expect(screen.queryByText("교환 대상 변경하기")).toBeNull();
    expect(mocks.detail).not.toHaveBeenCalled();
    expect(mocks.proposals).not.toHaveBeenCalled();
  });

  it("records the existing unguarded proposal submission for an invalid request ID", async () => {
    mocks.postId = "bad";
    const { result } = openHook();
    act(() => result.current.proposalForm.setValue("content", "제안"));
    await act(async () => result.current.submitProposal());
    await waitFor(() => expect(mocks.create).toHaveBeenCalled());
    expect(mocks.create).toHaveBeenCalledWith(
      { requestId: NaN },
      { lessonDate: undefined, content: "제안" },
    );
    expect(mocks.detail).not.toHaveBeenCalled();
    act(() => result.current.acceptProposal(101));
    await waitFor(() =>
      expect(mocks.accept).toHaveBeenCalledWith({ requestId: NaN, proposalId: 101 }),
    );
  });
});
