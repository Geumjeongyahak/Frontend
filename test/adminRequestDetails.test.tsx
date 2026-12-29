import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminAbsenceRequestsDetailPanel } from "@/components/admin/absence-requests/AdminAbsenceRequestsDetailPanel";
import { AdminLessonExchangeRequestsDetailPanel } from "@/components/admin/lesson-exchange/AdminLessonExchangeRequestsDetailPanel";

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

const approve = vi.fn();
const reject = vi.fn();
const absence = {
  selectedAbsence: { id: 1, title: "결강 확인", status: "PENDING" as const, reason: "검증" },
  rejectNote: "",
  setRejectNote: vi.fn(),
  handleApprove: approve,
  handleReject: reject,
  isActionPending: false,
};

function exchange(status: string) {
  return {
    selectedRequestId: 2,
    lessonExchangeDetailQuery: {
      data: { id: 2, title: "교환 확인", status, content: "검증" },
      isLoading: false,
      isError: false,
    },
    rejectNote: "",
    setRejectNote: vi.fn(),
    handleApprove: approve,
    handleReject: reject,
    isActionPending: false,
  } as unknown as Parameters<typeof AdminLessonExchangeRequestsDetailPanel>[0]["viewModel"];
}

it("결강 상세의 상태와 승인 확인을 유지한다", () => {
  render(<AdminAbsenceRequestsDetailPanel {...absence} />);
  expect(screen.getByText("결강 확인")).toBeTruthy();
  expect(screen.getByText("승인 대기")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "승인" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("승인하시겠습니까?")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "확인" }));
  expect(approve).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("교환 상세의 처리 가능 상태와 승인 확인을 유지한다", () => {
  const { rerender } = render(
    <AdminLessonExchangeRequestsDetailPanel viewModel={exchange("PENDING")} />,
  );
  expect(screen.getByText("교환 확인")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "승인" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("승인하시겠습니까?")).toBeTruthy();
  fireEvent.click(within(dialog).getByRole("button", { name: "확인" }));
  expect(approve).toHaveBeenCalledTimes(1);
  rerender(<AdminLessonExchangeRequestsDetailPanel viewModel={exchange("APPROVED")} />);
  expect(screen.queryByRole("button", { name: "승인" })).toBeNull();
});
