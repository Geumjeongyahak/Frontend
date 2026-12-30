import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import FinanceRequestDetailPage from "@/components/staff/finance-management/FinanceRequestDetailPage";

const mocks = vi.hoisted(() => ({
  user: { id: 7, role: "STAFF" },
  detail: vi.fn(),
  proposal: vi.fn(),
  resolution: vi.fn(),
  adminProposal: vi.fn(),
  adminResolution: vi.fn(),
  update: vi.fn(),
  adminUpdate: vi.fn(),
  error: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@fsd/widgets/navigation/staff-sidebar", () => ({ StaffSidebar: () => null }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: "authenticated", user: mocks.user }),
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.error, success: vi.fn() } }));
vi.mock("@fsd/entities/requests/purchase-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/purchase-request")>()),
  getPurchaseRequestDetail: mocks.detail,
  generatePurchaseRequestProposalDocument: mocks.proposal,
  generatePurchaseRequestResolutionDocument: mocks.resolution,
  generateAdminPurchaseRequestProposalDocument: mocks.adminProposal,
  generateAdminPurchaseRequestResolutionDocument: mocks.adminResolution,
  updatePurchaseItemReceipts: mocks.update,
  updateAdminPurchaseItemReceipts: mocks.adminUpdate,
}));
vi.mock("@fsd/entities/organization/classroom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/classroom")>()),
  getClassrooms: async () => ({ content: [] }),
}));
vi.mock("@fsd/entities/organization/department", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/department")>()),
  getDepartments: async () => ({ departments: [] }),
}));
vi.mock("@fsd/entities/vendor", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/vendor")>()),
  getVendors: async () => [],
}));

let client: QueryClient;
const createUrl = vi.fn(() => "blob:document");
const revokeUrl = vi.fn();
const originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user = { id: 7, role: "STAFF" };
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    status: "PURCHASED",
    paymentType: "PREPAID",
    title: "품의",
    items: [{ id: 1, name: "교재", quantity: 1 }],
    transactions: [{ id: 1, vendorId: 8, vendorName: "거래처", itemNames: ["교재"], amount: 100 }],
  });
  const blob = new Blob(["document"]);
  for (const mock of [mocks.proposal, mocks.resolution, mocks.adminProposal, mocks.adminResolution])
    mock.mockResolvedValue(blob);
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createUrl });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeUrl });
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
  if (originalCreate) Object.defineProperty(URL, "createObjectURL", originalCreate);
  else Reflect.deleteProperty(URL, "createObjectURL");
  if (originalRevoke) Object.defineProperty(URL, "revokeObjectURL", originalRevoke);
  else Reflect.deleteProperty(URL, "revokeObjectURL");
});

async function mount() {
  render(
    <QueryClientProvider client={client}>
      <FinanceRequestDetailPage requestId={12} />
    </QueryClientProvider>,
  );
  await screen.findByText("품의");
}

it.each([
  ["신청자", 7, "STAFF", true, true],
  ["관리자", 9, "ADMIN", true, true],
  ["매니저", 9, "MANAGER", true, false],
  ["다른 교원", 9, "STAFF", false, false],
])("%s의 출력·보고 수정 권한을 구분한다", async (_label, id, role, print, edit) => {
  mocks.user = { id, role };
  await mount();
  if (print) {
    expect(
      (screen.getByRole("button", { name: "품의서 출력" }) as HTMLButtonElement).disabled,
    ).toBe(false);
    expect(
      (screen.getByRole("button", { name: "결의서 출력" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  } else expect(screen.queryByRole("button", { name: "품의서 출력" })).toBeNull();
  const edits = screen.queryAllByRole("button", { name: "수정" });
  if (edit) {
    expect(edits.length).toBeGreaterThan(1);
    fireEvent.click(edits[edits.length - 1]);
    expect(await screen.findByText("구매 완료 보고 수정")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(await screen.findByText("구매 완료 보고")).toBeTruthy();
  } else expect(edits).toHaveLength(0);
});

it.each([
  ["신청자", 7, "STAFF", false],
  ["관리자", 9, "ADMIN", true],
  ["매니저", 9, "MANAGER", false],
])("%s의 문서 생성 경로와 다운로드를 확인한다", async (_label, id, role, admin) => {
  mocks.user = { id, role };
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    status: "CONFIRMED",
    paymentType: "PREPAID",
    title: "품의",
    items: [{ id: 1, name: "교재" }],
  });
  const downloads: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  await mount();
  fireEvent.click(screen.getByRole("button", { name: "품의서 출력" }));
  await waitFor(() => expect(downloads).toEqual(["품의서.docx"]));
  await waitFor(() =>
    expect(
      (screen.getByRole("button", { name: "결의서 출력" }) as HTMLButtonElement).disabled,
    ).toBe(false),
  );
  fireEvent.click(screen.getByRole("button", { name: "결의서 출력" }));
  await waitFor(() => expect(downloads).toEqual(["품의서.docx", "결의서.docx"]));
  expect(admin ? mocks.adminProposal : mocks.proposal).toHaveBeenCalledWith({ requestId: 12 });
  expect(admin ? mocks.adminResolution : mocks.resolution).toHaveBeenCalledWith({ requestId: 12 });
  expect(admin ? mocks.proposal : mocks.adminProposal).not.toHaveBeenCalled();
  expect(admin ? mocks.resolution : mocks.adminResolution).not.toHaveBeenCalled();
  expect(revokeUrl).toHaveBeenCalledTimes(2);
});

it("문서 생성 실패는 오류를 표시하고 다운로드하지 않는다", async () => {
  mocks.proposal.mockRejectedValueOnce(new Error("출력 실패"));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await mount();
  fireEvent.click(screen.getByRole("button", { name: "품의서 출력" }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(click).not.toHaveBeenCalled();
  expect(createUrl).not.toHaveBeenCalled();
  expect(mocks.proposal).toHaveBeenCalledTimes(1);
});

it.each([
  ["신청자", 7, "STAFF", false],
  ["관리자", 9, "ADMIN", true],
])("%s는 보고 수정 내용을 해당 API로 저장한다", async (_label, id, role, admin) => {
  mocks.user = { id, role };
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    status: "PURCHASED",
    paymentType: "PREPAID",
    title: "품의",
    items: [{ id: 1, name: "교재" }],
    transactions: [
      {
        id: 1,
        vendorId: 8,
        vendorName: "거래처",
        itemNames: ["교재"],
        amount: 100,
        paymentMethod: "CARD",
      },
    ],
  });
  mocks.update.mockResolvedValue({});
  mocks.adminUpdate.mockResolvedValue({});
  await mount();
  const edits = screen.getAllByRole("button", { name: "수정" });
  fireEvent.click(edits[edits.length - 1]);
  const price = document.querySelector<HTMLInputElement>("#price-1")!;
  fireEvent.change(price, { target: { value: "120" } });
  fireEvent.click(screen.getByRole("button", { name: "수정 완료" }));
  const update = admin ? mocks.adminUpdate : mocks.update;
  await waitFor(() =>
    expect(update).toHaveBeenCalledWith(
      { requestId: 12 },
      { transactions: [{ vendorId: 8, itemNames: ["교재"], amount: 120, paymentMethod: "CARD" }] },
    ),
  );
  expect(admin ? mocks.update : mocks.adminUpdate).not.toHaveBeenCalled();
});

it("관리자 결의서 생성 실패 시 다운로드하지 않는다", async () => {
  mocks.user = { id: 9, role: "ADMIN" };
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    status: "CONFIRMED",
    paymentType: "PREPAID",
    title: "품의",
  });
  mocks.adminResolution.mockRejectedValueOnce(new Error("출력 실패"));
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  await mount();
  fireEvent.click(screen.getByRole("button", { name: "결의서 출력" }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(mocks.adminResolution).toHaveBeenCalledWith({ requestId: 12 });
  expect(click).not.toHaveBeenCalled();
  expect(createUrl).not.toHaveBeenCalled();
});
