import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MeetingRecordsPage from "@fsd/_app/routes/staff-meeting-records-page";
import {
  MeetingRecordAbsenceSection,
  MeetingRecordProvider,
} from "@fsd/_pages/archive/meeting-records";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  update: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  replace: vi.fn(),
  status: "authenticated",
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: mocks.status, user: { id: 7, name: "교원" } }),
}));
vi.mock("@fsd/entities/meeting-record", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/meeting-record")>()),
  getMeetingRecords: mocks.list,
  createAbsenceReport: mocks.create,
  updateAbsenceReport: mocks.update,
  deleteAbsenceReport: mocks.remove,
}));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  mocks.status = "authenticated";
  mocks.list.mockImplementation(async ({ mineOnly }: { mineOnly: boolean }) => ({
    content: [{ id: mineOnly ? 2 : 1, title: mineOnly ? "내 회의록" : "전체 회의록" }],
    totalElements: 1,
    totalPages: 1,
  }));
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function mount(element: React.ReactNode) {
  return render(
    <QueryClientProvider client={client}>
      <MeetingRecordProvider
        session={{ status: "authenticated", user: { id: 7, name: "교원" } }}
        Editor={() => null}
        Viewer={() => null}
      >
        {element}
      </MeetingRecordProvider>
    </QueryClientProvider>,
  );
}

it("회의록 목록은 인증 후 mineOnly를 전환하고 이전 결과를 숨긴다", async () => {
  mocks.status = "unauthenticated";
  const { rerender } = mount(<MeetingRecordsPage initialPage={1} initialMineOnly={false} />);
  expect(screen.getByText("로그인이 필요합니다.")).toBeTruthy();
  expect(mocks.list).not.toHaveBeenCalled();
  mocks.status = "authenticated";
  rerender(
    <QueryClientProvider client={client}>
      <MeetingRecordsPage initialPage={1} initialMineOnly={false} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("전체 회의록")).toBeTruthy();
  const toggle = screen.getByRole("button", { name: "내가 작성한 글만 보기" });
  fireEvent.click(toggle);
  expect(await screen.findByText("내 회의록")).toBeTruthy();
  expect(screen.queryByText("전체 회의록")).toBeNull();
  expect(toggle.getAttribute("aria-pressed")).toBe("true");
  expect(mocks.list).toHaveBeenLastCalledWith({
    page: 0,
    size: 10,
    keyword: undefined,
    mineOnly: true,
  });
  fireEvent.click(toggle);
  expect(await screen.findByText("전체 회의록")).toBeTruthy();
  expect(mocks.list).toHaveBeenLastCalledWith({
    page: 0,
    size: 10,
    keyword: undefined,
    mineOnly: false,
  });
});

it("불참 사유 수정 실패는 입력을 유지하고 오류를 표시하며 재시도를 허용한다", async () => {
  mocks.update.mockRejectedValueOnce(new Error("저장 실패")).mockResolvedValueOnce({
    id: 9,
    authorId: 7,
    reason: "새 사유",
    opinion: "새 의견",
  });
  const { container } = mount(
    <MeetingRecordAbsenceSection
      recordId={3}
      meetingStatus="BEFORE_MEETING"
      initialReports={[
        { id: 9, authorId: 7, author: "교원", reason: "기존 사유", opinion: "기존 의견" },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  const form = within(container.querySelector<HTMLFormElement>("#absence-report-edit-form-9")!);
  fireEvent.change(form.getByPlaceholderText("불참사유"), { target: { value: " 새 사유 " } });
  fireEvent.change(form.getByPlaceholderText("의견"), { target: { value: " 새 의견 " } });
  fireEvent.click(form.getByRole("button", { name: "수정 완료" }));
  expect(await screen.findByRole("alert")).toHaveProperty(
    "textContent",
    "불참 사유서 수정에 실패했습니다.",
  );
  expect(form.getByPlaceholderText("불참사유")).toHaveProperty("value", " 새 사유 ");
  expect(form.getByPlaceholderText("의견")).toHaveProperty("value", " 새 의견 ");
  expect(mocks.update).toHaveBeenLastCalledWith(
    { recordId: 3, absenceReportId: 9 },
    { reason: "새 사유", opinion: "새 의견" },
  );
  fireEvent.click(form.getByRole("button", { name: "수정 완료" }));
  expect(await screen.findByText("새 사유")).toBeTruthy();
  expect(screen.getByText("새 의견")).toBeTruthy();
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  expect(mocks.update).toHaveBeenCalledTimes(2);
});

it("회의 후에는 불참 사유 작성과 수정 버튼을 표시하지 않는다", () => {
  mount(
    <MeetingRecordAbsenceSection
      recordId={3}
      meetingStatus="AFTER_MEETING"
      initialReports={[{ id: 9, authorId: 7, reason: "기존 사유" }]}
    />,
  );
  expect(screen.getByText("기존 사유")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "작성 완료" })).toBeNull();
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
});
