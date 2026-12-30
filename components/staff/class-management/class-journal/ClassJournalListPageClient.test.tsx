import "@/test/setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import ClassJournalListPageClient from "./ClassJournalListPageClient";

const navigation = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigation.push }),
  useSearchParams: () => new URLSearchParams("keyword=국어&mine=1&page=2"),
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: "authenticated", user: { role: "ADMIN" } }),
}));

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
  vi.restoreAllMocks();
  navigation.push.mockClear();
});

it("keeps PC journal search, links and administrator sheet printing", async () => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(API_BASE_URL + "/api/v1/daily-schedules", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        content: [
          {
            dailyScheduleId: 31,
            lessonDate: "2026-06-01",
            classroomName: "장미반",
            teacherName: "김교사",
            lessons: [{ period: 1, subjectName: "국어", note: "읽기 활동" }],
          },
        ],
        page: 1,
        size: 8,
        totalElements: 10,
        totalPages: 2,
      });
    }),
    http.get(API_BASE_URL + "/api/v1/daily-schedules/journal-sheet-link", () =>
      HttpResponse.json({ url: "https://example.test/sheet" }),
    ),
  );
  const open = vi.spyOn(window, "open").mockReturnValue(null);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <ClassJournalListPageClient />
    </QueryClientProvider>,
  );
  const cardText = await screen.findByText("읽기 활동");
  expect(cardText.closest("a")?.getAttribute("href")).toBe(
    "/staff/class-management/class-journal/31",
  );
  expect(screen.getByRole("link", { name: "새 수업 일지 작성하기" }).getAttribute("href")).toBe(
    "/staff/class-management/class-journal/new",
  );
  expect(requests[0].get("keyword")).toBe("국어");
  expect(requests[0].get("mine")).toBe("true");
  expect(requests[0].get("page")).toBe("1");
  expect(requests[0].get("size")).toBe("8");
  expect(screen.getByRole("link", { name: "이전 페이지" }).getAttribute("href")).toBe(
    "/staff/class-management/class-journal?keyword=%EA%B5%AD%EC%96%B4&mine=1",
  );
  fireEvent.change(screen.getByRole("textbox", { name: "수업 일지 검색" }), {
    target: { value: " 수학 " },
  });
  fireEvent.click(screen.getByRole("button", { name: "검색" }));
  expect(navigation.push).toHaveBeenCalledWith(
    "/staff/class-management/class-journal?keyword=%EC%88%98%ED%95%99&mine=1",
  );
  fireEvent.click(screen.getByRole("checkbox", { name: "내가 작성한 일지만 보기" }));
  expect(navigation.push).toHaveBeenLastCalledWith(
    "/staff/class-management/class-journal?keyword=%EA%B5%AD%EC%96%B4",
  );
  fireEvent.click(screen.getByRole("button", { name: "수업 일지 출력" }));
  await waitFor(() =>
    expect(open).toHaveBeenCalledWith(
      "https://example.test/sheet",
      "_blank",
      "noopener,noreferrer",
    ),
  );
});

it("announces spreadsheet loading while the journal output link is pending", async () => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(API_BASE_URL + "/api/v1/daily-schedules/journal-sheet-link", async () => {
      await pending;
      return HttpResponse.json({ url: "https://example.test/sheet" });
    }),
    http.get(API_BASE_URL + "/api/v1/daily-schedules", () =>
      HttpResponse.json({ content: [], totalPages: 1 }),
    ),
  );
  vi.spyOn(window, "open").mockReturnValue(null);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <ClassJournalListPageClient />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "수업 일지 출력" }));
  try {
    const status = await screen.findByText("스프레드시트 불러오는 중...");
    expect(status.closest('[role="status"]')?.getAttribute("aria-live")).toBe("polite");
  } finally {
    release();
  }
  await waitFor(() => expect(screen.queryByText("스프레드시트 불러오는 중...")).toBeNull());
});
