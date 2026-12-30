import "./setup";

import { cleanup, render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import BoardListPageClient from "@/components/staff/board/BoardListPageClient";
import BoardDetailPageClient from "@/components/staff/board/BoardDetailPageClient";
import BoardCreatePageClient from "@/components/staff/board/BoardCreatePageClient";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

vi.mock("@/components/admin/posts/ToastViewerField", () => ({
  default: ({ value }: { value: string }) => <div>{value}</div>,
}));
vi.mock("@/components/admin/posts/ToastEditorField", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/staff/board",
  useSearchParams: () => new URLSearchParams(),
}));

let client: QueryClient;
afterEach(() => {
  cleanup();
  client?.clear();
});

it.each(["list", "detail", "create"] as const)(
  "%s 게시판과 사이드바는 각각 사용자를 조회한다",
  async (page) => {
    let reads = 0;
    setAccessToken(VALID_ACCESS_TOKEN);
    server.use(
      http.get(API_BASE_URL + "/api/v1/users/me", () => {
        reads++;
        return HttpResponse.json({ id: 7, name: "합성 교원", role: "VOLUNTEER" });
      }),
    );
    client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        {page === "list" ? (
          <BoardListPageClient initialPage={1} />
        ) : page === "detail" ? (
          <BoardDetailPageClient channelId={5} postId={9} />
        ) : (
          <BoardCreatePageClient />
        )}
      </QueryClientProvider>,
    );
    await waitFor(() => expect(reads).toBe(2));
  },
);
