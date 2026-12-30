import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SchoolRulesPage from "@/components/staff/archive/school-rules/SchoolRulesPage";

const api = vi.hoisted(() => ({
  session: { status: "authenticated", user: { role: "ADMIN" } },
  channels: vi.fn(),
  posts: vi.fn(),
  detail: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: () => api.session }));
vi.mock("@fsd/entities/content/channel", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/content/channel")>()),
  getChannels: api.channels,
}));
vi.mock("@fsd/entities/content/post", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/content/post")>()),
  getChannelPosts: api.posts,
  getPost: api.detail,
  createPost: api.create,
  updatePost: api.update,
  deletePost: api.remove,
}));
vi.mock("react-toastify", () => ({ toast: { success: api.success, error: api.error } }));
vi.mock("@/components/admin/posts/ToastEditorField", () => ({
  default: ({
    initialValue,
    onChange,
  }: {
    initialValue: string;
    onChange: (value: string) => void;
  }) => (
    <textarea
      aria-label="교칙 편집"
      value={initialValue}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));
vi.mock("@/components/admin/posts/ToastViewerField", () => ({
  default: ({ value }: { value: string }) => <div>{value}</div>,
}));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  api.session = { status: "authenticated", user: { role: "ADMIN" } };
  api.channels.mockResolvedValue([{ id: 3, name: "교칙", channelType: "GUIDE" }]);
  api.posts.mockResolvedValue({ content: [{ id: 8, title: "교칙" }] });
  api.detail.mockResolvedValue({ id: 8, channelId: 3, title: "교칙", contentHtml: "<p>기존</p>" });
  api.update.mockResolvedValue({ id: 8, channelId: 3 });
  api.remove.mockResolvedValue(undefined);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function openPage() {
  return render(
    <QueryClientProvider client={client}>
      <SchoolRulesPage />
    </QueryClientProvider>,
  );
}

it("관리자는 교칙을 조회하고 비관리자는 편집할 수 없다", async () => {
  api.session.user.role = "TEACHER";
  openPage();
  expect(await screen.findByText("<p>기존</p>")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "편집" })).toBeNull();
  expect(api.channels).toHaveBeenCalledWith({ channelType: "GUIDE", name: "교칙", isActive: true });
  expect(api.posts).toHaveBeenCalledWith(
    { channelId: 3 },
    { status: "PUBLISHED", page: 0, size: 1 },
  );
  expect(api.detail).toHaveBeenCalledWith({ channelId: 3, postId: 8 });
  expect(client.getQueryData(["staff", "archive", "school-rules", "channels"])).toBeDefined();
  expect(
    client.getQueryData(["posts", "board", "detail", { channelId: 3, postId: 8 }]),
  ).toBeDefined();
});

it("편집 취소는 저장하지 않고 기존 본문으로 돌아간다", async () => {
  openPage();
  await screen.findByText("<p>기존</p>");
  fireEvent.click(screen.getByRole("button", { name: "편집" }));
  fireEvent.change(screen.getByLabelText("교칙 편집"), { target: { value: "임시 본문" } });
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(screen.getByText("<p>기존</p>")).toBeTruthy();
  expect(api.update).not.toHaveBeenCalled();
  expect(api.create).not.toHaveBeenCalled();
});

it("저장 실패 시 편집을 유지하고 재시도 성공 시 캐시를 갱신한다", async () => {
  api.update.mockRejectedValueOnce(new Error("실패"));
  const invalidate = vi.spyOn(client, "invalidateQueries");
  openPage();
  await screen.findByText("<p>기존</p>");
  fireEvent.click(screen.getByRole("button", { name: "편집" }));
  const editor = screen.getByLabelText("교칙 편집") as HTMLTextAreaElement;
  fireEvent.change(editor, { target: { value: "  <p>변경</p>  " } });
  fireEvent.click(screen.getByRole("button", { name: "수정 완료" }));
  await waitFor(() => expect(api.error).toHaveBeenCalledWith("교칙 저장에 실패했습니다."));
  expect(screen.getByLabelText("교칙 편집")).toHaveProperty("value", "  <p>변경</p>  ");
  fireEvent.click(screen.getByRole("button", { name: "수정 완료" }));
  await waitFor(() => expect(api.success).toHaveBeenCalledWith("교칙을 저장했습니다."));
  expect(api.update).toHaveBeenLastCalledWith(
    { channelId: 3, postId: 8 },
    {
      title: "교칙",
      contentHtml: "<p>변경</p>",
      status: "PUBLISHED",
      allowComment: false,
    },
  );
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["posts"] });
  expect(screen.queryByLabelText("교칙 편집")).toBeNull();
});

it("삭제 실패는 편집을 유지하고 성공하면 조회 화면으로 돌아간다", async () => {
  api.remove.mockRejectedValueOnce(new Error("실패"));
  const invalidate = vi.spyOn(client, "invalidateQueries");
  openPage();
  await screen.findByText("<p>기존</p>");
  fireEvent.click(screen.getByRole("button", { name: "편집" }));
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  await waitFor(() => expect(api.error).toHaveBeenCalledWith("교칙 삭제에 실패했습니다."));
  expect(screen.getByLabelText("교칙 편집")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  await waitFor(() => expect(api.success).toHaveBeenCalledWith("교칙을 삭제했습니다."));
  expect(api.remove).toHaveBeenLastCalledWith({ channelId: 3, postId: 8 });
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ["posts"] });
  expect(screen.queryByLabelText("교칙 편집")).toBeNull();
});

it("게시글이 없으면 빈 내용은 저장할 수 없고 새 교칙을 생성한다", async () => {
  api.posts.mockResolvedValue({ content: [] });
  api.create.mockResolvedValue({ id: 9, channelId: 3 });
  openPage();
  await screen.findByText("등록된 교칙이 없습니다.");
  fireEvent.click(screen.getByRole("button", { name: "편집" }));
  const save = screen.getByRole("button", { name: "수정 완료" }) as HTMLButtonElement;
  expect(save.disabled).toBe(true);
  expect(screen.queryByRole("button", { name: "삭제" })).toBeNull();
  fireEvent.change(screen.getByLabelText("교칙 편집"), { target: { value: "새 교칙" } });
  fireEvent.click(save);
  await waitFor(() =>
    expect(api.create).toHaveBeenCalledWith(
      { channelId: 3 },
      {
        title: "교칙",
        contentHtml: "새 교칙",
        status: "PUBLISHED",
        allowComment: false,
      },
    ),
  );
  await waitFor(() => expect(api.success).toHaveBeenCalled());
});
