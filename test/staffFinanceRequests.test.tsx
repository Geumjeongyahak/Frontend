import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPurchaseRequestWithProposal } from "@fsd/features/purchasing/create-purchase-request";
import FinanceRequestCreatePage from "@/components/staff/finance-management/FinanceRequestCreatePage";
import FinanceRequestListPage from "@/components/staff/finance-management/FinanceRequestListPage";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  save: vi.fn(),
  upload: vi.fn(),
  attach: vi.fn(),
  remove: vi.fn(),
  list: vi.fn(),
  push: vi.fn(),
  replace: vi.fn(),
  error: vi.fn(),
  status: "authenticated",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: mocks.replace }),
}));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: mocks.status, user: { id: 7, name: "교원" } }),
}));
vi.mock("@fsd/shared/api/http", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/shared/api/http")>()),
  getAccessToken: () => "test-token",
  getRefreshToken: () => null,
}));
vi.mock("@fsd/_app/navigation/staff-sidebar", () => ({ default: () => null }));
vi.mock("@fsd/widgets/navigation/staff-sidebar", () => ({ StaffSidebar: () => null }));
vi.mock("@fsd/entities/organization/classroom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/classroom")>()),
  getClassrooms: async () => ({ content: [{ id: 1, name: "1반" }] }),
}));
vi.mock("@fsd/entities/organization/department", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/department")>()),
  getDepartments: async () => ({
    departments: [
      { id: 2, name: "운영부" },
      { id: 3, name: "교육부" },
      { id: 4, name: "총무부" },
    ],
  }),
}));
vi.mock("@fsd/entities/vendor", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/vendor")>()),
  getVendors: async () => [],
}));
vi.mock("@fsd/entities/requests/purchase-request", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/requests/purchase-request")>()),
  createPurchaseRequest: mocks.create,
  savePurchaseRequestProposal: mocks.save,
  uploadPurchaseItemImage: mocks.upload,
  attachPurchaseRequestProposalReceipt: mocks.attach,
  deletePurchaseRequest: mocks.remove,
  getPurchaseRequests: mocks.list,
}));
vi.mock("react-toastify", () => ({ toast: { error: mocks.error } }));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.status = "authenticated";
  mocks.create.mockResolvedValue({ id: 12 });
  mocks.save.mockResolvedValue({});
  mocks.upload.mockImplementation(async (file: File) => ({ fileId: file.name }));
  mocks.attach.mockResolvedValue({});
  mocks.remove.mockResolvedValue({});
  mocks.list.mockResolvedValue({ content: [], totalPages: 1 });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
  vi.restoreAllMocks();
});
function mount(page: React.ReactNode) {
  return render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
}
function change(element: HTMLElement, value: string) {
  fireEvent.change(element, { target: { value } });
}
function submitButton() {
  return screen.getByRole("button", { name: "결제 신청서 제출하기" }) as HTMLButtonElement;
}
async function fillCommon() {
  await screen.findByRole("option", { name: "1반" });
  change(screen.getByPlaceholderText("제목"), " 신청 제목 ");
  change(screen.getByLabelText(/분반/), "classroom:1");
}
function selectOption(value: string) {
  const select = screen
    .getAllByRole("combobox")
    .find((element) =>
      Array.from(element.querySelectorAll("option")).some((option) => option.value === value),
    );
  expect(select, value).toBeDefined();
  change(select!, value);
}

it("실 결제 필수값과 수량을 검사하고 실패 입력을 유지한 뒤 성공 시 목록으로 이동한다", async () => {
  const remove = vi.spyOn(client, "removeQueries");
  mount(<FinanceRequestCreatePage />);
  expect(submitButton().disabled).toBe(true);
  await fillCommon();
  change(screen.getByPlaceholderText("품목"), " 교재 ");
  change(screen.getByPlaceholderText("1"), "0");
  expect(submitButton().disabled).toBe(true);
  change(screen.getByPlaceholderText("1"), "2");
  change(screen.getByPlaceholderText("결제 사유"), " 수업 ");
  mocks.create.mockRejectedValueOnce(new Error("저장 실패"));
  fireEvent.click(submitButton());
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("저장 실패"));
  expect(screen.getByPlaceholderText("품목")).toHaveProperty("value", " 교재 ");
  expect(remove).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
  fireEvent.click(submitButton());
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/staff/finance-management"));
  expect(mocks.create.mock.calls[1][0]).toMatchObject({
    title: "신청 제목",
    paymentType: "ACTUAL",
    classroomId: 1,
    departmentId: null,
    items: [{ name: "교재", quantity: 2, reason: "수업", paymentType: "ACTUAL" }],
  });
  expect(remove).toHaveBeenCalledWith({ queryKey: ["purchase-requests"] });
  expect(mocks.save).not.toHaveBeenCalled();
});

it("선금 결제는 품의와 영수증 연결 실패 뒤 생성 요청을 정리하고 입력을 유지한다", async () => {
  const remove = vi.spyOn(client, "removeQueries");
  const { container } = mount(<FinanceRequestCreatePage />);
  await fillCommon();
  fireEvent.click(screen.getByRole("checkbox", { name: "선금 결제" }));
  expect(submitButton().disabled).toBe(true);
  selectOption("교통비");
  selectOption("무급강사교통비");
  expect(submitButton().disabled).toBe(false);
  const file = new File(["receipt"], "receipt.png", { type: "image/png" });
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
  mocks.attach.mockRejectedValueOnce(new Error("연결 실패"));
  mocks.remove.mockRejectedValueOnce(new Error("정리 실패"));
  fireEvent.click(submitButton());
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("연결 실패"));
  expect(mocks.create.mock.calls[0][0]).toMatchObject({
    paymentType: "PREPAID",
    items: [{ name: "무급강사교통비", quantity: 1, reason: "교통비", paymentType: "PREPAID" }],
  });
  expect(mocks.save).toHaveBeenCalledWith({ requestId: 12 }, expect.any(Object));
  expect(mocks.upload).toHaveBeenCalledWith(file, "receipt.png");
  expect(mocks.attach).toHaveBeenCalledWith({ requestId: 12 }, { fileId: "receipt.png" });
  expect(mocks.remove).toHaveBeenCalledWith({ requestId: 12 });
  expect(screen.getByText("receipt.png")).toBeTruthy();
  expect(screen.getByPlaceholderText("제목")).toHaveProperty("value", " 신청 제목 ");
  expect(mocks.push).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it("목록은 결제 유형·검색·내 신청과 페이지를 요청하고 인증 전 행을 숨긴다", async () => {
  mocks.list.mockResolvedValue({
    content: [
      {
        id: 12,
        title: "선금 신청",
        paymentType: "PREPAID",
        status: "PENDING",
        classroomName: "1반",
      },
      {
        id: 13,
        title: "실제 신청",
        paymentType: "ACTUAL",
        status: "APPROVED",
        departmentName: "운영부",
      },
    ],
    totalPages: 3,
    totalElements: 20,
  });
  const { rerender } = mount(
    <FinanceRequestListPage currentPage={2} initialKeyword="교재" initialPaymentType="PREPAID" />,
  );
  expect(await screen.findByText("선금 신청")).toBeTruthy();
  expect(screen.getByText("실제 신청")).toBeTruthy();
  expect(screen.getByText("선금 신청").closest("a")?.getAttribute("href")).toBe(
    "/staff/finance-management/12",
  );
  expect(mocks.list).toHaveBeenCalledWith({
    mine: undefined,
    paymentType: "PREPAID",
    keyword: "교재",
    page: 1,
    size: 9,
  });
  fireEvent.click(screen.getByRole("button", { name: "내가 작성한 글만 보기" }));
  await waitFor(() =>
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ mine: true, paymentType: "PREPAID", page: 1 }),
    ),
  );
  change(screen.getByRole("textbox", { name: "결제 신청 검색" }), " 책 ");
  fireEvent.click(screen.getByRole("button", { name: "검색" }));
  expect(mocks.replace).toHaveBeenCalledWith(
    "/staff/finance-management?keyword=%EC%B1%85&paymentType=PREPAID",
    { scroll: false },
  );
  fireEvent.click(screen.getByRole("button", { name: /선금 결제/ }));
  fireEvent.click(screen.getByRole("option", { name: "실 결제" }));
  expect(mocks.replace).toHaveBeenLastCalledWith(
    "/staff/finance-management?keyword=%EC%B1%85&paymentType=ACTUAL",
    { scroll: false },
  );
  mocks.status = "unauthenticated";
  rerender(
    <QueryClientProvider client={client}>
      <FinanceRequestListPage currentPage={2} initialKeyword="교재" initialPaymentType="PREPAID" />
    </QueryClientProvider>,
  );
  expect(screen.queryByText("선금 신청")).toBeNull();
});

it("선금 품의 저장과 영수증 연결이 끝난 뒤 목록 캐시를 제거한다", async () => {
  const calls: string[] = [];
  mocks.create.mockImplementation(async () => {
    calls.push("create");
    return { id: 12 };
  });
  mocks.save.mockImplementation(async () => {
    calls.push("save");
    return {};
  });
  mocks.upload.mockImplementation(async (file: File) => {
    calls.push("upload:" + file.name);
    return { fileId: file.name };
  });
  mocks.attach.mockImplementation(async (_path, body) => {
    calls.push("attach:" + body.fileId);
    return {};
  });
  const remove = vi.spyOn(client, "removeQueries");
  const { container } = mount(<FinanceRequestCreatePage />);
  await fillCommon();
  fireEvent.click(screen.getByRole("checkbox", { name: "선금 결제" }));
  selectOption("교통비");
  selectOption("무급강사교통비");
  const files = [
    new File(["a"], "a.png", { type: "image/png" }),
    new File(["b"], "b.png", { type: "image/png" }),
  ];
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files } });
  fireEvent.click(submitButton());
  await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/staff/finance-management"));
  expect(calls).toEqual([
    "create",
    "save",
    "upload:a.png",
    "attach:a.png",
    "upload:b.png",
    "attach:b.png",
  ]);
  expect(remove).toHaveBeenCalledWith({ queryKey: ["purchase-requests"] });
  expect(mocks.remove).not.toHaveBeenCalled();
});

it("선금 품의 저장 실패 시 정리를 시도하고 최초 오류를 유지한다", async () => {
  const remove = vi.spyOn(client, "removeQueries");
  const { container } = mount(<FinanceRequestCreatePage />);
  await fillCommon();
  fireEvent.click(screen.getByRole("checkbox", { name: "선금 결제" }));
  selectOption("교통비");
  selectOption("무급강사교통비");
  const file = new File(["receipt"], "receipt.png", { type: "image/png" });
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } });
  mocks.save.mockRejectedValueOnce(new Error("품의 저장 실패"));
  mocks.remove.mockRejectedValueOnce(new Error("정리 실패"));
  fireEvent.click(submitButton());
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("품의 저장 실패"));
  expect(mocks.remove).toHaveBeenCalledWith({ requestId: 12 });
  expect(mocks.upload).not.toHaveBeenCalled();
  expect(mocks.attach).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
  expect(screen.getByText("receipt.png")).toBeTruthy();
});

it("선금 업로드 응답에 파일 ID가 없으면 연결을 중단하고 요청을 정리한다", async () => {
  const { container } = mount(<FinanceRequestCreatePage />);
  await fillCommon();
  fireEvent.click(screen.getByRole("checkbox", { name: "선금 결제" }));
  selectOption("교통비");
  selectOption("무급강사교통비");
  const files = [
    new File(["first"], "first.png", { type: "image/png" }),
    new File(["second"], "second.png", { type: "image/png" }),
  ];
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files } });
  mocks.upload.mockResolvedValueOnce({});
  fireEvent.click(submitButton());
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith("영수증 파일 업로드에 실패했습니다."),
  );
  expect(mocks.upload).toHaveBeenCalledTimes(1);
  expect(mocks.attach).not.toHaveBeenCalled();
  expect(mocks.remove).toHaveBeenCalledWith({ requestId: 12 });
  expect(mocks.push).not.toHaveBeenCalled();
});

it("생성된 ID가 있을 때만 품의를 조립하고 조립 실패도 정리한다", async () => {
  const failure = new Error("품의 조립 실패");
  const buildProposal = vi.fn(() => {
    throw failure;
  });
  const body = { title: "제목", content: "내용", paymentType: "PREPAID" as const, items: [] };
  mocks.create.mockResolvedValueOnce({});
  await expect(
    createPurchaseRequestWithProposal(body, { buildProposal, receiptFiles: [] }),
  ).resolves.toEqual({});
  expect(buildProposal).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();

  mocks.remove.mockRejectedValueOnce(new Error("정리 실패"));
  await expect(
    createPurchaseRequestWithProposal(body, { buildProposal, receiptFiles: [] }),
  ).rejects.toBe(failure);
  expect(buildProposal).toHaveBeenCalledTimes(1);
  expect(mocks.remove).toHaveBeenCalledWith({ requestId: 12 });
  expect(mocks.save).not.toHaveBeenCalled();
  expect(mocks.create.mock.invocationCallOrder[1]).toBeLessThan(
    buildProposal.mock.invocationCallOrder[0],
  );
});

it("선금으로 전환할 때 첫 품목만 남기고 수량을 1로 바꾼다", async () => {
  mount(<FinanceRequestCreatePage />);
  change(screen.getByPlaceholderText("품목"), "첫 품목");
  change(screen.getByPlaceholderText("1"), "4");
  fireEvent.click(screen.getByRole("button", { name: "품목 추가하기" }));
  change(screen.getAllByPlaceholderText("품목")[1], "둘째 품목");
  fireEvent.click(screen.getByRole("checkbox", { name: "선금 결제" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "실 결제" }));
  expect(screen.getAllByPlaceholderText("품목")).toHaveLength(1);
  expect(screen.getByPlaceholderText("품목")).toHaveProperty("value", "첫 품목");
  expect(screen.getByPlaceholderText("1")).toHaveProperty("value", "1");
  change(screen.getByPlaceholderText("1"), "3");
  fireEvent.click(screen.getByRole("checkbox", { name: "실 결제" }));
  expect(screen.getByPlaceholderText("1")).toHaveProperty("value", "3");
});

it("협조 첫 직위는 부서 이름 변경과 재조회에만 기본값을 적용한다", async () => {
  const departments = [
    { id: 2, name: "운영부" },
    { id: 3, name: "교육부" },
    { id: 4, name: "총무부" },
  ];
  mount(<FinanceRequestCreatePage />);
  fireEvent.click(screen.getByRole("checkbox", { name: "선금 결제" }));
  const select = () => screen.getByText("요구 부서").nextElementSibling!.querySelector("select")!;
  const position = () =>
    screen
      .getByText("협조")
      .closest("tr")!
      .nextElementSibling!.querySelector<HTMLInputElement>('input[placeholder="직위"]')!;
  await screen.findByText("교육부", { selector: 'option[value="3"]' });
  change(select(), "2");
  expect(position()).toHaveProperty("value", "운영부장");
  change(position(), "수동 직위");
  act(() => {
    client.setQueryData(["departments", "finance-request-create"], {
      departments: departments.map((d) => (d.id === 3 ? { ...d, name: "교육지원부" } : d)),
    });
  });
  await screen.findByText("교육지원부", { selector: 'option[value="3"]' });
  expect(position()).toHaveProperty("value", "수동 직위");
  change(select(), "3");
  expect(position()).toHaveProperty("value", "교육지원부장");
  change(select(), "2");
  expect(position()).toHaveProperty("value", "운영부장");
  act(() => {
    client.setQueryData(["departments", "finance-request-create"], {
      departments: departments.map((d) => (d.id === 2 ? { ...d, name: "지원부" } : d)),
    });
  });
  await waitFor(() => expect(position()).toHaveProperty("value", "지원부장"));
  change(select(), "4");
  expect(position()).toHaveProperty("value", "");
  change(select(), "");
  expect(position()).toHaveProperty("value", "");
});
