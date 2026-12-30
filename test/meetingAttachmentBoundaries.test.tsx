import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MeetingRecordFormPage from "@fsd/_app/routes/staff-meeting-record-form-page";
import { extractMeetingRecordAttachments } from "@fsd/_pages/archive/meeting-records";

const api = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  attach: vi.fn(),
  remove: vi.fn(),
  push: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: api.push }) }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: "authenticated", user: { id: 7, name: "교원" } }),
}));
vi.mock("react-toastify", () => ({ toast: { success: api.success, error: api.error } }));
vi.mock("@fsd/entities/meeting-record", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/meeting-record")>()),
  createMeetingRecord: api.create,
  updateMeetingRecord: api.update,
  attachMeetingRecordFile: api.attach,
  deleteMeetingRecordAttachment: api.remove,
}));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function mount(element: React.ReactNode) {
  return render(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
}
function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function marker(payload: unknown) {
  return (
    '<div data-meeting-attachments="' +
    encodeURIComponent(JSON.stringify(payload)) +
    '" style="display:none"></div>'
  );
}

it("레거시 첨부는 마지막 표시의 유효한 항목만 순서대로 읽고 모든 표시를 본문에서 제거한다", () => {
  const a = { fileId: "a", originalName: "가.pdf", downloadUrl: "/a" };
  const b = { fileId: "b", originalName: "나.pdf", downloadUrl: "/b", viewUrl: "/view" };
  const result = extractMeetingRecordAttachments(
    " <p>안건</p>" + marker([a]) + marker([b, null, { fileId: 3 }, a]) + " ",
  );
  expect(result).toEqual({ content: "<p>안건</p>", attachments: [b, a] });
  expect(extractMeetingRecordAttachments("본문" + marker({ invalid: true }))).toEqual({
    content: "본문",
    attachments: [],
  });
  expect(
    extractMeetingRecordAttachments(
      "본문" + '<div data-meeting-attachments="%ZZ" style="display:none"></div>',
    ),
  ).toEqual({
    content: "본문",
    attachments: [],
  });
  expect(extractMeetingRecordAttachments()).toEqual({ content: "", attachments: [] });
});

it("회의록 저장 후 첨부를 병렬 처리하고 일부 실패 시 저장 안내와 상세 이동을 유지한다", async () => {
  const first = deferred();
  const second = deferred();
  api.create.mockResolvedValue({ id: 42 });
  api.attach.mockReturnValueOnce(first.promise).mockReturnValueOnce(
    second.promise.then(() => {
      throw new Error("실패");
    }),
  );
  const { container } = mount(<MeetingRecordFormPage />);
  fireEvent.change(screen.getByPlaceholderText("제목"), { target: { value: " 회의 " } });
  fireEvent.change(screen.getByLabelText("안건 편집"), { target: { value: " 안건 " } });
  const files = [new File(["a"], "a.pdf"), new File(["b"], "b.pdf")];
  fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files } });
  fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
  await waitFor(() => expect(api.attach).toHaveBeenCalledTimes(2));
  expect(api.create).toHaveBeenCalledWith({ title: "회의", agenda: "안건" });
  expect(api.attach).toHaveBeenNthCalledWith(1, { recordId: 42 }, files[0], "a.pdf");
  expect(api.attach).toHaveBeenNthCalledWith(2, { recordId: 42 }, files[1], "b.pdf");
  expect(api.create.mock.invocationCallOrder[0]).toBeLessThan(
    api.attach.mock.invocationCallOrder[0],
  );
  first.resolve();
  expect(api.push).not.toHaveBeenCalled();
  second.resolve();
  await waitFor(() => expect(api.push).toHaveBeenCalledWith("/staff/archive/meeting-records/42"));
  expect(api.error).toHaveBeenCalledWith(
    "파일 1개 업로드에 실패했습니다. 레코드는 저장되었습니다.",
  );
  expect(api.success).not.toHaveBeenCalled();
  expect(screen.queryByText("b.pdf")).toBeNull();
});

it("기존 회의 첨부는 즉시 삭제를 요청하고 완료된 뒤 화면에서 제거한다", async () => {
  const deletion = deferred();
  api.remove.mockReturnValue(deletion.promise);
  mount(
    <MeetingRecordFormPage
      mode="edit"
      initialRecord={{
        id: 42,
        title: "회의",
        agenda: "안건",
        attachments: [
          { fileId: "file-a", originalName: "a.pdf" },
          { fileId: "file-b", originalName: "b.pdf" },
        ],
      }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "a.pdf 삭제" }));
  expect(api.remove).toHaveBeenCalledWith({ recordId: 42, fileId: "file-a" });
  expect(screen.getByText("a.pdf")).toBeTruthy();
  deletion.resolve();
  await waitFor(() => expect(screen.queryByText("a.pdf")).toBeNull());
  expect(screen.getByText("b.pdf")).toBeTruthy();
  expect(api.update).not.toHaveBeenCalled();
});

vi.mock("@fsd/shared/ui/rich-text", () => ({
  ToastViewerField: ({ value }: { value: string }) => <div>{value}</div>,
  ToastEditorField: ({
    initialValue,
    onChange,
  }: {
    initialValue: string;
    onChange: (value: string) => void;
  }) => (
    <textarea
      aria-label="안건 편집"
      defaultValue={initialValue}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));
