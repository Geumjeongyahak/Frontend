import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BoardCommentSection from "@/components/staff/board/BoardCommentSection";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  user: { id: 7, name: "교원", role: "VOLUNTEER" },
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: "authenticated", user: api.user }),
}));
vi.mock("@fsd/entities/content/post", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/content/post")>()),
  getComments: api.list,
  createComment: api.create,
  updateComment: api.update,
  deleteComment: api.remove,
}));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue([
    { id: 1, authorId: 7, authorName: "교원", content: "내 댓글" },
    { id: 2, authorId: 8, authorName: "다른 교원", content: "다른 댓글" },
    { id: 3, parentCommentId: 1, authorId: 7, authorName: "교원", content: "기존 답글" },
  ]);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});

it("댓글 실패 후 입력을 유지하고 답글·수정·삭제에 동일한 캐시를 갱신한다", async () => {
  render(
    <QueryClientProvider client={client}>
      <BoardCommentSection channelId={10} postId={20} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("내 댓글")).toBeTruthy();
  const other = screen.getByText("다른 댓글").closest("article");
  expect(other).toBeTruthy();
  expect(within(other!).queryByRole("button", { name: "수정" })).toBeNull();
  expect(within(other!).queryByRole("button", { name: "삭제" })).toBeNull();
  expect(
    client.getQueryData(["comments", "board", "detail", { channelId: 10, postId: 20 }]),
  ).toBeTruthy();
  api.create.mockRejectedValueOnce(new Error("실패")).mockResolvedValue({});
  const input = screen.getByPlaceholderText("내용");
  fireEvent.change(input, { target: { value: " 새 댓글 " } });
  fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
  expect(await screen.findByText("댓글 등록에 실패했습니다.")).toBeTruthy();
  expect(input).toHaveProperty("value", " 새 댓글 ");
  fireEvent.click(screen.getByRole("button", { name: "작성 완료" }));
  await waitFor(() => expect(input).toHaveProperty("value", ""));
  expect(api.create).toHaveBeenLastCalledWith(
    { channelId: 10, postId: 20 },
    { content: "새 댓글", parentCommentId: undefined },
  );
  const replyButtons = screen.getAllByRole("button", { name: "댓글 추가" });
  fireEvent.click(replyButtons[0]);
  const replyInput = screen.getAllByPlaceholderText("내용")[1];
  fireEvent.change(replyInput, { target: { value: " 답글 " } });
  fireEvent.click(screen.getAllByRole("button", { name: "작성 완료" })[1]);
  await waitFor(() =>
    expect(api.create).toHaveBeenLastCalledWith(
      { channelId: 10, postId: 20 },
      { content: "답글", parentCommentId: 1 },
    ),
  );
  await waitFor(() => expect(screen.getAllByPlaceholderText("내용")).toHaveLength(1));
  const ownBody = screen.getByText("내 댓글");
  const item = ownBody.closest("article");
  expect(item).toBeTruthy();
  fireEvent.click(within(item!).getByRole("button", { name: "수정" }));
  const edit = screen.getAllByPlaceholderText("내용")[1];
  fireEvent.change(edit, { target: { value: " 수정 " } });
  fireEvent.click(screen.getByRole("button", { name: "수정 완료" }));
  await waitFor(() =>
    expect(api.update).toHaveBeenCalledWith(
      { channelId: 10, postId: 20, commentId: 1 },
      { content: "수정" },
    ),
  );
  await waitFor(() => expect(screen.queryByRole("button", { name: "수정 완료" })).toBeNull());
  fireEvent.click(within(item!).getByRole("button", { name: "삭제" }));
  await waitFor(() =>
    expect(api.remove).toHaveBeenCalledWith({ channelId: 10, postId: 20, commentId: 1 }),
  );
  expect(api.list.mock.calls.length).toBeGreaterThanOrEqual(4);
});
