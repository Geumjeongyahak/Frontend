import "./setup";

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import BoardListPageClient from "@/components/staff/board/BoardListPageClient";
import BoardDetailPageClient from "@/components/staff/board/BoardDetailPageClient";

const session = vi.hoisted(() => ({
  current: { status: "unauthenticated", user: null } as {
    status: string;
    user: { id: number; role: string; name: string } | null;
  },
}));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: () => session.current }));
vi.mock("@/components/admin/posts/ToastViewerField", () => ({
  default: ({ value }: { value: string }) => <div>{value}</div>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/staff/board",
  useSearchParams: () => new URLSearchParams(),
}));

let client: QueryClient;
beforeEach(() => {
  session.current = { status: "unauthenticated", user: null };
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});

it("공개 공지는 인증 없이 조회하고 작성 버튼을 표시하지 않는다", async () => {
  const headers: (string | null)[] = [];
  server.use(
    http.get(`${API_BASE_URL}/api/v1/posts`, ({ request }) => {
      headers.push(request.headers.get("authorization"));
      return HttpResponse.json({
        content: [{ id: 9, channelId: 5, channelType: "NOTICE", title: "공개 공지" }],
        totalPages: 1,
      });
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <BoardListPageClient initialPage={1} initialBoardType="NOTICE" />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("공개 공지")).toBeTruthy();
  expect(headers).toEqual([null]);
  expect(screen.queryByRole("link", { name: "글쓰기" })).toBeNull();
});

it("작성자 상세 삭제 실패 시 본문과 수정 권한을 유지한다", async () => {
  session.current = { status: "authenticated", user: { id: 7, role: "VOLUNTEER", name: "교원" } };
  setAccessToken(VALID_ACCESS_TOKEN);
  let deletes = 0;
  const url = `${API_BASE_URL}/api/v1/channels/5/posts/9`;
  server.use(
    http.get(url, () =>
      HttpResponse.json({
        id: 9,
        channelId: 5,
        title: "교원 게시글",
        authorId: 7,
        authorName: "교원",
        contentHtml: "<p>본문</p>",
        allowComment: false,
      }),
    ),
    http.delete(url, () => {
      deletes++;
      return HttpResponse.json({}, { status: 403 });
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <BoardDetailPageClient channelId={5} postId={9} />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("교원 게시글")).toBeTruthy();
  expect(screen.getByText("수정")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  expect(await screen.findByText("게시글 삭제에 실패했습니다.")).toBeTruthy();
  expect(screen.getByText("교원 게시글")).toBeTruthy();
  expect(deletes).toBe(1);
});
