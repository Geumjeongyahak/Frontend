import "@/test/setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import ExchangeListPageClient from "@/app/staff/class-management/exchange-request/ExchangeListPageClient";
import AbsenceListPageClient from "@/components/staff/class-management/absence-request/AbsenceListPageClient";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
  query: "page=2&mineOnly=1",
  status: "authenticated",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: () => ({ status: nav.status }) }));

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
  nav.replace.mockReset();
  nav.push.mockReset();
  nav.status = "authenticated";
});
function renderPage(Page: typeof ExchangeListPageClient) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  return client;
}

it.each([
  ["exchange-request", "lesson-exchange-requests", "수업 교환", ExchangeListPageClient],
  ["absence-request", "absence-requests", "수업 결강", AbsenceListPageClient],
] as const)("%s 목록의 요청, 검색과 링크를 유지한다", async (route, endpoint, title, Page) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(API_BASE_URL + "/api/v1/" + endpoint, ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        content: [
          {
            id: 21,
            title: "신청 제목",
            classroomName: "1반",
            requestedByName: "교원",
            status: "APPROVED",
            createdAt: "2026-06-12T00:00:00Z",
          },
        ],
        totalPages: 3,
        totalElements: 19,
        page: 1,
        size: 9,
      });
    }),
  );
  const client = renderPage(Page);
  expect((await screen.findByText("신청 제목")).closest("a")?.getAttribute("href")).toBe(
    "/staff/class-management/" + route + "/21",
  );
  expect(screen.getByRole("link", { name: title + " 신청하기" }).getAttribute("href")).toBe(
    "/staff/class-management/" + route + "/new",
  );
  expect(requests[0].get("mine")).toBe("true");
  expect(requests[0].get("page")).toBe("1");
  expect(requests[0].get("size")).toBe("9");
  expect(client.getQueryData([endpoint, 2, 9, true, ""])).toBeTruthy();
  expect(screen.getByRole("link", { name: "다음 페이지" }).getAttribute("href")).toBe(
    "/staff/class-management/" + route + "?mineOnly=1&page=3",
  );
  expect(screen.getByRole("link", { name: "내 신청서만 보기" }).getAttribute("href")).toBe(
    "/staff/class-management/" + route,
  );
  fireEvent.change(screen.getByRole("textbox", { name: title + " 신청 검색" }), {
    target: { value: " 검색 " },
  });
  fireEvent.click(screen.getByRole("button", { name: "검색" }));
  expect(nav.replace).toHaveBeenCalledWith("/staff/class-management/" + route, { scroll: false });
  await waitFor(() =>
    expect(requests.some((request) => request.get("keyword") === "검색")).toBe(true),
  );
});

it.each([ExchangeListPageClient, AbsenceListPageClient])(
  "미인증 목록은 요청과 작성 링크를 숨긴다",
  async (Page) => {
    nav.status = "unauthenticated";
    const client = renderPage(Page);
    expect(screen.getByText("로그인이 필요합니다.")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /신청하기/ })).toBeNull();
    expect(
      client
        .getQueryCache()
        .getAll()
        .every((query) => query.state.fetchStatus === "idle"),
    ).toBe(true);
  },
);
