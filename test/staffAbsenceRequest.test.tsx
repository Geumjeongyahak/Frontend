import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AbsenceRequestForm from "@/components/staff/class-management/absence-request/AbsenceRequestForm";
import AbsencePostPage from "@/app/staff/class-management/absence-request/[postId]/page";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  detail: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  toastError: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  params: { postId: "12" },
  user: { id: 7, role: "TEACHER" },
  status: "authenticated",
}));

vi.mock("@fsd/entities/requests/absence-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/absence-request")>()),
  createAbsenceRequest: mocks.create,
  getAbsenceRequestDetail: mocks.detail,
  updateAbsenceRequest: mocks.update,
  deleteAbsenceRequest: mocks.remove,
}));
vi.mock("next/navigation", () => ({
  useParams: () => mocks.params,
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: mocks.status, user: mocks.user }),
}));
vi.mock("@/api/request/request.api", () => ({
  createAbsenceRequest: mocks.create,
  getAbsenceRequestDetail: mocks.detail,
  updateAbsenceRequest: mocks.update,
  deleteAbsenceRequest: mocks.remove,
}));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  getCurrentUser: async () => ({ name: "교원", teacherAssignments: [] }),
}));
vi.mock("@/api/user/user.api", () => ({
  getCurrentUser: async () => ({ name: "교원", teacherAssignments: [] }),
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.toastError } }));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.params = { postId: "12" };
  mocks.status = "authenticated";
  mocks.user = { id: 7, role: "TEACHER" };
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    title: "원래 제목",
    reason: "원래 사유",
    status: "PENDING",
  });
  vi.spyOn(window, "alert").mockImplementation(() => undefined);
  vi.spyOn(window, "confirm").mockReturnValue(false);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});

function openDetail() {
  return render(
    <QueryClientProvider client={client}>
      <AbsencePostPage />
    </QueryClientProvider>,
  );
}

it("requires a reason and retains the form after a failed submission", async () => {
  mocks.create.mockRejectedValueOnce(new Error("저장 실패"));
  const { container } = render(
    <QueryClientProvider client={client}>
      <AbsenceRequestForm />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByPlaceholderText("제목"), { target: { value: " 결강 " } });
  const date = container.querySelector('input[type="date"]')!;
  fireEvent.change(date, { target: { value: "2026-06-01" } });
  fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
  expect(window.alert).toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
  const reason = screen.getByPlaceholderText("결강 신청 사유");
  fireEvent.change(reason, { target: { value: " 사유 입력 " } });
  fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
  await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
  expect(mocks.create.mock.calls[0][0]).toEqual({
    lessonDate: "2026-06-01",
    title: "결강",
    reason: "사유 입력",
  });
  expect(reason).toHaveProperty("value", " 사유 입력 ");
  expect(screen.getByPlaceholderText("제목")).toHaveProperty("value", " 결강 ");
  expect(mocks.push).not.toHaveBeenCalled();
});

it("cancels edits, restores server values on reentry and retains failed edits", async () => {
  mocks.update.mockRejectedValueOnce(new Error("수정 실패"));
  openDetail();
  await screen.findByText("원래 제목");
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  const [title, reason] = screen.getAllByRole("textbox");
  fireEvent.change(title, { target: { value: "변경 제목" } });
  fireEvent.change(reason, { target: { value: "변경 사유" } });
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  const [newTitle, newReason] = screen.getAllByRole("textbox");
  expect(newTitle).toHaveProperty("value", "원래 제목");
  expect(newReason).toHaveProperty("value", "원래 사유");
  fireEvent.change(newReason, { target: { value: "수정 사유" } });
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
  expect(mocks.update).toHaveBeenCalledWith(
    { requestId: 12 },
    { title: "원래 제목", reason: "수정 사유" },
  );
  expect(newReason).toHaveProperty("value", "수정 사유");
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  expect(window.confirm).toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("hides management for other teachers and disables it for approved requests", async () => {
  mocks.user = { id: 8, role: "TEACHER" };
  const { unmount } = openDetail();
  await screen.findByText("원래 제목");
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  expect(screen.queryByRole("button", { name: "삭제" })).toBeNull();
  unmount();
  mocks.user = { id: 8, role: "ADMIN" };
  mocks.detail.mockResolvedValueOnce({
    id: 12,
    requestedById: 7,
    title: "승인 제목",
    status: "APPROVED",
  });
  client.clear();
  openDetail();
  await screen.findByText("승인 제목");
  expect(screen.getByRole("button", { name: "수정" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "삭제" })).toHaveProperty("disabled", true);
});

it("does not fetch an invalid request ID", async () => {
  mocks.params = { postId: "invalid" };
  openDetail();
  await waitFor(() => expect(screen.getByRole("button", { name: "목록" })).toBeTruthy());
  expect(mocks.detail).not.toHaveBeenCalled();
});

it("allows an admin to confirm deletion of a pending request", async () => {
  mocks.user = { id: 8, role: "ADMIN" };
  mocks.remove.mockResolvedValueOnce(undefined);
  vi.mocked(window.confirm).mockReturnValue(true);
  openDetail();
  await screen.findByText("원래 제목");
  expect(screen.getByRole("button", { name: "수정" })).toHaveProperty("disabled", false);
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  await waitFor(() =>
    expect(mocks.push).toHaveBeenCalledWith("/staff/class-management/absence-request"),
  );
  expect(mocks.remove.mock.calls[0][0]).toEqual({ requestId: 12 });
  expect(mocks.refresh).toHaveBeenCalled();
});

it.each(["0", "-1", "1.5"])(
  "does not fetch a non-positive or fractional ID: %s",
  async (postId) => {
    mocks.params = { postId };
    openDetail();
    await waitFor(() => expect(screen.getByRole("button", { name: "목록" })).toBeTruthy());
    expect(mocks.detail).not.toHaveBeenCalled();
  },
);

it("refreshes the detail and list after a successful edit", async () => {
  mocks.update.mockResolvedValueOnce({});
  const invalidate = vi.spyOn(client, "invalidateQueries");
  openDetail();
  await screen.findByText("원래 제목");
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  const [title, reason] = screen.getAllByRole("textbox");
  fireEvent.change(title, { target: { value: " 수정 제목 " } });
  fireEvent.change(reason, { target: { value: " 수정 사유 " } });
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(window.alert).toHaveBeenCalledWith("결강 신청서가 수정되었습니다."));
  expect(mocks.update.mock.calls[0].slice(0, 2)).toEqual([
    { requestId: 12 },
    { title: "수정 제목", reason: "수정 사유" },
  ]);
  expect(invalidate.mock.calls.map(([filters]) => filters?.queryKey)).toEqual([
    ["absence-request", 12],
    ["absence-requests"],
  ]);
  expect(screen.queryByRole("button", { name: "저장" })).toBeNull();
});

it("does not fetch or offer management without an authenticated session", () => {
  mocks.status = "unauthenticated";
  openDetail();
  expect(mocks.detail).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  expect(screen.queryByRole("button", { name: "삭제" })).toBeNull();
});

it("keeps the detail open when deletion fails", async () => {
  mocks.remove.mockRejectedValueOnce(new Error("삭제 실패"));
  vi.mocked(window.confirm).mockReturnValue(true);
  openDetail();
  await screen.findByText("원래 제목");
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  await waitFor(() => expect(mocks.toastError).toHaveBeenCalled());
  expect(mocks.remove.mock.calls[0][0]).toEqual({ requestId: 12 });
  expect(mocks.push).not.toHaveBeenCalled();
  expect(screen.getByText("원래 제목")).toBeTruthy();
});
