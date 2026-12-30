import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import MobilePaymentRequestsPage from "@/pwa/components/MobilePaymentRequestsPage";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  detail: vi.fn(),
  create: vi.fn(),
  report: vi.fn(),
  update: vi.fn(),
  upload: vi.fn(),
  vendors: vi.fn(),
  classrooms: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 7, name: "교원" },
    refreshSession: vi.fn(),
  }),
}));
vi.mock("@fsd/entities/requests/purchase-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/purchase-request")>()),
  getPurchaseRequests: api.list,
  getPurchaseRequestDetail: api.detail,
  createPurchaseRequest: api.create,
  reportPurchase: api.report,
  uploadPurchaseItemImage: api.upload,
  updatePurchaseItemReceipts: api.update,
}));
vi.mock("@fsd/entities/vendor", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/vendor")>()),
  getVendors: api.vendors,
}));
vi.mock("@fsd/entities/organization/classroom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/classroom")>()),
  getClassrooms: api.classrooms,
}));
vi.mock("react-toastify", () => ({ toast: { success: api.success, error: api.error } }));
vi.mock("@fsd/shared/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/shared/ui")>()),
  MobileRequestShell: ({ action, children }: { action: ReactNode; children: ReactNode }) => (
    <main>
      {action}
      {children}
    </main>
  ),
}));

const request = {
  id: 42,
  title: "교재 신청",
  status: "APPROVED",
  paymentType: "PREPAID",
  items: [
    { id: 1, name: " 국어, 수학 ", quantity: 1 },
    { id: 2, name: "영어, 과학", quantity: 2 },
  ],
};
let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue({ content: [request], totalPages: 1, totalElements: 1 });
  api.detail.mockResolvedValue(request);
  api.vendors.mockResolvedValue([
    { id: 2, name: "문구점", balance: 100 },
    { id: 3, name: "서점", balance: 200 },
  ]);
  api.classrooms.mockResolvedValue({ content: [{ id: 1, name: "장미반" }] });
  api.report.mockResolvedValue({ id: 42 });
  api.update.mockResolvedValue({ id: 42 });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
function openPage() {
  return render(
    <QueryClientProvider client={client}>
      <MobilePaymentRequestsPage />
    </QueryClientProvider>,
  );
}
function change(element: HTMLElement, value: string) {
  fireEvent.change(element, { target: { value } });
}
async function openReport() {
  fireEvent.click(await screen.findByRole("button", { name: /교재 신청/ }));
  fireEvent.click(await screen.findByRole("button", { name: "구매 완료 보고하기" }));
}

it("splits prepaid item names per transaction, retains edits on upload and report failures, then refreshes", async () => {
  api.upload
    .mockRejectedValueOnce(new Error("업로드 실패"))
    .mockResolvedValue({ fileId: "file-new" });
  api.report.mockRejectedValueOnce(new Error("저장 실패")).mockResolvedValueOnce({ id: 42 });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  const { container } = openPage();
  await openReport();
  const vendors = screen.getAllByLabelText("구매처");
  const prices = screen.getAllByLabelText("금액");
  await screen.findAllByRole("option", { name: "문구점" });
  change(vendors[0], "2");
  change(vendors[1], "3");
  change(prices[0], "30");
  change(prices[1], "50");
  const file = new File(["receipt"], "receipt.png", { type: "image/png" });
  const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [file] } });
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(api.error).toHaveBeenCalledTimes(1));
  expect(api.report).not.toHaveBeenCalled();
  expect(prices[0]).toHaveProperty("value", "30");
  expect(vendors[1]).toHaveProperty("value", "3");
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(api.error).toHaveBeenCalledTimes(2));
  const body = {
    transactions: [
      { vendorId: 2, itemNames: ["국어", "수학"], amount: 30, receiptFileId: "file-new" },
      { vendorId: 3, itemNames: ["영어", "과학"], amount: 50 },
    ],
  };
  expect(api.report).toHaveBeenLastCalledWith({ requestId: 42 }, body);
  expect(invalidate).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "제출" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce());
  expect(api.report).toHaveBeenLastCalledWith({ requestId: 42 }, body);
  expect(api.upload).toHaveBeenCalledTimes(3);
  expect(invalidate.mock.calls.map(([arg]) => arg?.queryKey)).toEqual([
    ["purchase-request", 42],
    ["purchase-requests"],
    ["vendors", "list"],
  ]);
  expect(screen.queryByRole("button", { name: "제출" })).toBeNull();
});

it("updates an actual-payment purchase using existing receipt IDs and supports cancel", async () => {
  const purchased = {
    ...request,
    status: "PURCHASED",
    paymentType: "ACTUAL",
    transactions: [
      { id: 11, vendorId: 2, itemNames: ["교재", "공책"], amount: 30, receiptFileId: "old-file" },
    ],
  };
  api.list.mockResolvedValue({ content: [purchased], totalPages: 1 });
  api.detail.mockResolvedValue(purchased);
  openPage();
  fireEvent.click(await screen.findByRole("button", { name: /교재 신청/ }));
  fireEvent.click(await screen.findByRole("button", { name: "수정" }));
  change(screen.getByLabelText("금액"), "40");
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(api.update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  expect(screen.getByLabelText("금액")).toHaveProperty("value", "30");
  change(screen.getByLabelText("금액"), "40");
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce());
  expect(api.update).toHaveBeenCalledWith(
    { requestId: 42 },
    {
      transactions: [
        { vendorId: 2, itemNames: ["교재", "공책"], amount: 40, receiptFileId: "old-file" },
      ],
    },
  );
  expect(api.report).not.toHaveBeenCalled();
  expect(api.upload).not.toHaveBeenCalled();
});

it("retains the actual-payment application after failure and resets it on retry success", async () => {
  api.create.mockRejectedValueOnce(new Error("실패")).mockResolvedValueOnce({ id: 42 });
  openPage();
  fireEvent.click(screen.getByRole("button", { name: "작성" }));
  const submit = screen.getByRole("button", { name: "결제 신청서 제출" });
  expect(submit).toHaveProperty("disabled", true);
  change(screen.getByLabelText("제목"), " 신청 ");
  await screen.findByRole("option", { name: "장미반" });
  change(screen.getByLabelText("소속"), "classroom:1");
  change(screen.getByLabelText("품목명"), " 공책 ");
  fireEvent.click(submit);
  await waitFor(() => expect(api.error).toHaveBeenCalledOnce());
  expect(screen.getByLabelText("제목")).toHaveProperty("value", " 신청 ");
  expect(screen.getByLabelText("품목명")).toHaveProperty("value", " 공책 ");
  fireEvent.click(screen.getByRole("button", { name: "결제 신청서 제출" }));
  await waitFor(() => expect(api.success).toHaveBeenCalledOnce());
  expect(api.create.mock.calls[1][0]).toMatchObject({
    title: "신청",
    paymentType: "ACTUAL",
    classroomId: 1,
    items: [{ name: "공책", quantity: 1, paymentType: "ACTUAL" }],
  });
  expect(screen.queryByLabelText("제목")).toBeNull();
});
