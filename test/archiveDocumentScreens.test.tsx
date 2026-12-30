import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ArchiveDocumentListPage from "@/components/staff/archive/archive-document-section/ArchiveDocumentListPage";
import ArchiveDocumentDetailPage from "@/components/staff/archive/archive-document-section/ArchiveDocumentDetailPage";
import { archiveDocumentConfigs } from "@/config/archiveDocuments";

const api = vi.hoisted(() => ({
  channels: vi.fn(),
  posts: vi.fn(),
  post: vi.fn(),
  comments: vi.fn(),
  comment: vi.fn(),
  replace: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: api.replace }) }));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: "authenticated", user: { id: 7, name: "교원" } }),
}));
vi.mock("@/api/channel/channel.api", () => ({ getChannels: api.channels }));
vi.mock("@/api/classroom/classroom.api", () => ({
  getClassrooms: async () => ({ content: [{ id: 1, name: "개나리반" }] }),
}));
vi.mock("@/api/department/department.api", () => ({
  getDepartments: async () => ({ departments: [{ id: 2, name: "총무부" }] }),
}));
vi.mock("@/api/post/post.api", () => ({
  getPosts: api.posts,
  getPost: api.post,
  deletePost: vi.fn(),
  updatePost: vi.fn(),
  pinPost: vi.fn(),
}));
vi.mock("@fsd/entities/content/post", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/content/post")>()),
  getComments: api.comments,
  createComment: api.comment,
  updateComment: vi.fn(),
  deleteComment: vi.fn(),
}));
vi.mock("@/components/admin/posts/ToastViewerField", () => ({
  default: ({ value }: { value: string }) => <div>{value}</div>,
}));
vi.mock("@/components/admin/posts/ToastEditorField", () => ({ default: () => null }));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  api.channels.mockResolvedValue([
    { id: 11, name: "개나리반 인수인계서", channelType: "CUSTOM" },
    { id: 12, name: "총무부 인수인계서", channelType: "RESOURCE" },
    { id: 22, name: "시험 문제 자료", channelType: "RESOURCE" },
    { id: 23, name: "서류 양식", channelType: "CUSTOM" },
  ]);
  api.posts.mockResolvedValue({
    content: [{ id: 8, title: "자료 제목", authorId: 7, authorName: "교원" }],
    totalPages: 1,
  });
  api.post.mockResolvedValue({
    id: 8,
    title: "자료 제목",
    authorId: 7,
    authorName: "교원",
    contentHtml: "자료 설명",
    allowComment: true,
    attachments: [{ fileId: "file-1", originalName: "자료.pdf", downloadUrl: "/file" }],
  });
  api.comments.mockResolvedValue([
    { id: 4, authorId: 7, authorName: "교원", content: "기존 댓글" },
  ]);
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

it.each([
  [archiveDocumentConfigs.exam, 22, "RESOURCE"],
  [archiveDocumentConfigs.forms, 23, "CUSTOM"],
] as const)(
  "$title 목록은 채널 유형과 검색어를 전달한다",
  async (config, channelId, channelType) => {
    mount(<ArchiveDocumentListPage config={config} initialPage={1} />);
    expect(await screen.findByText("자료 제목")).toBeTruthy();
    expect(api.posts).toHaveBeenLastCalledWith(
      expect.objectContaining({ channelId, channelType, page: 0, size: 9 }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: config.title + " 검색" }), {
      target: { value: " 자료 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "검색" }));
    await waitFor(() =>
      expect(api.posts).toHaveBeenLastCalledWith(
        expect.objectContaining({ channelId, channelType, title: "자료" }),
      ),
    );
  },
);

it("인수인계서는 반·부서 선택에 맞는 채널을 조회한다", async () => {
  mount(<ArchiveDocumentListPage config={archiveDocumentConfigs.handover} initialPage={1} />);
  expect(await screen.findByText("자료 제목")).toBeTruthy();
  expect(api.posts).toHaveBeenLastCalledWith(
    expect.objectContaining({ channelId: 11, channelType: "CUSTOM" }),
  );
  fireEvent.click(screen.getByRole("button", { name: /반별/ }));
  fireEvent.click(screen.getByRole("option", { name: "부서별" }));
  await waitFor(() =>
    expect(api.posts).toHaveBeenLastCalledWith(
      expect.objectContaining({ channelId: 12, channelType: "RESOURCE" }),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: /총무부/ }));
  expect(screen.getByRole("option", { name: "총무부" })).toBeTruthy();
  fireEvent.click(screen.getByRole("option", { name: "총무부" }));
  expect(
    screen.getByRole("button", { name: "내가 작성한 글만 보기" }).getAttribute("aria-pressed"),
  ).toBe("false");
});

it.each(Object.values(archiveDocumentConfigs))(
  "$title 상세는 첨부와 댓글을 표시하고 댓글 실패 입력을 유지한다",
  async (config) => {
    api.comment.mockRejectedValueOnce(new Error("실패")).mockResolvedValueOnce({ id: 5 });
    mount(<ArchiveDocumentDetailPage config={config} postId={8} channelId={config.channelId} />);
    expect(await screen.findByRole("link", { name: "자료.pdf 다운로드" })).toBeTruthy();
    expect(await screen.findByText("기존 댓글")).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith({ channelId: config.channelId, postId: 8 });
    expect(api.comments).toHaveBeenCalledWith({ channelId: config.channelId, postId: 8 });
    const input = screen.getByPlaceholderText("내용");
    fireEvent.change(input, { target: { value: " 새 댓글 " } });
    fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
    expect(await screen.findByText("댓글 등록에 실패했습니다.")).toBeTruthy();
    expect(input).toHaveProperty("value", " 새 댓글 ");
    expect(api.comment).toHaveBeenLastCalledWith(
      { channelId: config.channelId, postId: 8 },
      { content: "새 댓글", parentCommentId: undefined },
    );
    fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
    await waitFor(() => expect(input).toHaveProperty("value", ""));
  },
);

it("내가 작성한 글 필터는 현재 페이지의 다른 작성자 글을 숨긴다", async () => {
  api.posts.mockResolvedValue({
    content: [
      { id: 8, title: "내 자료", authorId: 7, authorName: "교원" },
      { id: 9, title: "다른 자료", authorId: 99, authorName: "다른 교원" },
    ],
    totalPages: 2,
  });
  mount(<ArchiveDocumentListPage config={archiveDocumentConfigs.forms} initialPage={1} />);
  expect(await screen.findByText("다른 자료")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "내가 작성한 글만 보기" }));
  await waitFor(() => expect(screen.queryByText("다른 자료")).toBeNull());
  expect(await screen.findByText("내 자료")).toBeTruthy();
});
