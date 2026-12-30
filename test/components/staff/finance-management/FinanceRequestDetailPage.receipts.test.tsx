import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import FinanceRequestDetailPage from "@/components/staff/finance-management/FinanceRequestDetailPage";

const mocks = vi.hoisted(() => ({
  detail: vi.fn(),
  save: vi.fn(),
  report: vi.fn(),
  upload: vi.fn(),
  attach: vi.fn(),
  remove: vi.fn(),
  error: vi.fn(),
  success: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@fsd/widgets/navigation/staff-sidebar", () => ({ StaffSidebar: () => null }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: "authenticated", user: { id: 7, role: "STAFF" } }),
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.error, success: mocks.success } }));
vi.mock("@fsd/entities/requests/purchase-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/purchase-request")>()),
  getPurchaseRequestDetail: mocks.detail,
  savePurchaseRequestProposal: mocks.save,
  reportPurchase: mocks.report,
  attachPurchaseRequestProposalReceipt: mocks.attach,
  deletePurchaseRequestProposalReceipt: mocks.remove,
  uploadPurchaseItemImage: mocks.upload,
}));
vi.mock("@fsd/entities/organization/classroom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/classroom")>()),
  getClassrooms: vi.fn(async () => ({ content: [] })),
}));
vi.mock("@fsd/entities/organization/department", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/department")>()),
  getDepartments: vi.fn(async () => ({ departments: [] })),
}));
vi.mock("@fsd/entities/vendor", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/vendor")>()),
  getVendors: vi.fn(async () => []),
}));

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.resetAllMocks();
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    status: "PENDING",
    paymentType: "PREPAID",
    title: "품의",
    proposal: {
      requestDepartmentId: 4,
      receipts: [{ id: 1, fileId: "old", originalName: "기존.png" }],
    },
  });
  mocks.save.mockResolvedValue({});
  mocks.report.mockResolvedValue({});
  mocks.upload.mockImplementation(async (file: File) => ({ fileId: file.name }));
  mocks.attach.mockResolvedValue({});
  mocks.remove.mockResolvedValue({});
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  client.clear();
  vi.unstubAllGlobals();
});

function button(label: string) {
  const result = [...container.querySelectorAll("button")].find(
    (element) => element.textContent?.trim() === label,
  );
  expect(result, label).toBeDefined();
  return result!;
}

async function editWithNewReceipts() {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <FinanceRequestDetailPage requestId={12} />
      </QueryClientProvider>,
    );
  });
  await vi.waitFor(() => expect(button("수정").disabled).toBe(false));
  await act(async () => button("수정").click());
  const input = container.querySelector<HTMLInputElement>('input[type="file"][name="files"]');
  expect(input).not.toBeNull();
  const files = [
    new File(["a"], "new-1.png", { type: "image/png" }),
    new File(["b"], "new-2.png", { type: "image/png" }),
  ];
  await act(async () => {
    Object.defineProperty(input!, "files", { configurable: true, value: files });
    input!.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(container.textContent).toContain("new-1.png");
  await act(async () => button("수정 완료").click());
}

describe("FINANCE-RECEIPT-001", () => {
  it("keeps existing receipts when the second new attachment fails", async () => {
    mocks.attach.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error("연결 실패"));
    await editWithNewReceipts();
    await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expect(mocks.upload).toHaveBeenCalledTimes(2);
    expect(mocks.attach.mock.calls).toEqual([
      [{ requestId: 12 }, { fileId: "new-1.png" }],
      [{ requestId: 12 }, { fileId: "new-2.png" }],
    ]);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.success).not.toHaveBeenCalled();
    expect(button("수정 완료")).toBeDefined();
    expect(mocks.detail).toHaveBeenCalledTimes(2);
  });

  it("removes the old receipt only after both new attachments succeed", async () => {
    const calls: string[] = [];
    mocks.attach.mockImplementation(async (_params, body) => calls.push(body.fileId));
    mocks.remove.mockImplementation(async () => calls.push("remove"));
    await editWithNewReceipts();
    await vi.waitFor(() => expect(mocks.success).toHaveBeenCalled());
    expect(calls).toEqual(["new-1.png", "new-2.png", "remove"]);
    expect(mocks.remove).toHaveBeenCalledWith({ requestId: 12, receiptId: 1 });
  });
});

it("retains selected receipt files after an upload failure without replacing existing receipts", async () => {
  mocks.upload
    .mockResolvedValueOnce({ fileId: "new-1.png" })
    .mockRejectedValueOnce(new Error("업로드 실패"));
  await editWithNewReceipts();
  await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(mocks.save).toHaveBeenCalledTimes(1);
  expect(mocks.upload).toHaveBeenCalledTimes(2);
  expect(mocks.attach).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(mocks.detail).toHaveBeenCalledTimes(2);
  expect(container.textContent).toContain("new-1.png");
  expect(container.textContent).toContain("new-2.png");
  expect(button("수정 완료")).toBeDefined();
});

it("does not attach a receipt when upload returns no file ID", async () => {
  mocks.upload.mockResolvedValueOnce({}).mockResolvedValueOnce({ fileId: "new-2.png" });
  await editWithNewReceipts();
  await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(mocks.attach).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(button("수정 완료")).toBeDefined();
});

it("retains item report inputs when an upload fails and refreshes after a partial report save", async () => {
  mocks.detail.mockResolvedValue({
    id: 12,
    requestedById: 7,
    status: "APPROVED",
    paymentType: "ACTUAL",
    title: "구매",
    items: [
      { id: 1, name: "품목 하나" },
      { id: 2, name: "품목 둘" },
    ],
    vendorBalances: [{ vendorId: 8, vendorName: "거래처" }],
    proposal: { receipts: [{ id: 5, fileId: "old", originalName: "기존.png" }] },
  });
  const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:receipt");
  try {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <FinanceRequestDetailPage requestId={12} />
        </QueryClientProvider>,
      );
    });
    await vi.waitFor(() => expect(container.querySelector("#vendor-1")).not.toBeNull());
    const change = async (selector: string, value: string | File) => {
      const input = container.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
      await act(async () => {
        if (value instanceof File)
          Object.defineProperty(input, "files", { configurable: true, value: [value] });
        else
          Object.getOwnPropertyDescriptor(
            input instanceof HTMLSelectElement
              ? HTMLSelectElement.prototype
              : HTMLInputElement.prototype,
            "value",
          )!.set!.call(input, value);
        input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    };
    for (const id of [1, 2]) {
      await change("#vendor-" + id, "8");
      await change("#price-" + id, "100");
      await change(
        "#receipt-" + id,
        new File(["image"], "item-" + id + ".png", { type: "image/png" }),
      );
    }
    mocks.upload
      .mockResolvedValueOnce({ fileId: "item-1.png" })
      .mockRejectedValueOnce(new Error("업로드 실패"));
    await act(async () => button("구매 완료 보고하기").click());
    await vi.waitFor(() => expect(mocks.error).toHaveBeenCalled());
    expect(mocks.report).not.toHaveBeenCalled();
    expect(container.textContent).toContain("item-1.png");
    expect(container.textContent).toContain("item-2.png");
    expect(container.querySelector<HTMLInputElement>("#price-1")?.value).toBe("100");
    mocks.attach.mockRejectedValueOnce(new Error("연결 실패"));
    await act(async () => button("구매 완료 보고하기").click());
    await vi.waitFor(() => expect(mocks.error).toHaveBeenCalledTimes(2));
    expect(mocks.report).toHaveBeenCalledTimes(1);
    expect(
      mocks.report.mock.calls[0][1].transactions.map(
        (item: { receiptFileId?: string }) => item.receiptFileId,
      ),
    ).toEqual(["item-1.png", "item-2.png"]);
    expect(mocks.attach).toHaveBeenCalledTimes(1);
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.detail.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(container.textContent).toContain("item-1.png");
    expect(button("구매 완료 보고하기")).toBeDefined();
  } finally {
    createUrl.mockRestore();
  }
});
