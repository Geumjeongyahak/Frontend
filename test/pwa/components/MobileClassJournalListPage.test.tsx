import "@/test/setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import MobileClassJournalListPage from "@/pwa/components/MobileClassJournalListPage";
import { MobileClassJournalListPage as MobileJournalPage } from "@fsd/_pages/mobile/class-journal";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  usePathname: () => "/journal",
}));

vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({ status: "authenticated", refreshSession: vi.fn() }),
}));

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});

it("filters mobile journals and expands read-only student attendance", async () => {
  const requests: URLSearchParams[] = [];
  let detailReads = 0;
  const schedule = {
    dailyScheduleId: 31,
    lessonDate: "2026-06-01",
    classroomName: "장미반",
    teacherName: "김교사",
    lessons: [{ period: 1, subjectName: "국어", note: "읽기 활동" }],
  };
  server.use(
    http.get(API_BASE_URL + "/api/v1/daily-schedules", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        content: [schedule],
        page: 0,
        size: 10,
        totalElements: 2,
        totalPages: 2,
      });
    }),
    http.get(API_BASE_URL + "/api/v1/daily-schedules/31", () => {
      detailReads++;
      return HttpResponse.json({
        ...schedule,
        studentAttendances: [
          { attendanceId: 1, studentId: 5, studentName: "김학생", status: "LATE" },
        ],
      });
    }),
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <MobileClassJournalListPage />
    </QueryClientProvider>,
  );
  const card = await screen.findByRole("button", { name: /장미반/ });
  expect(detailReads).toBe(0);
  fireEvent.click(card);
  expect(await screen.findByText("읽기 활동")).toBeTruthy();
  const attendance = (await screen.findByRole("combobox", {
    name: "김학생 출석 상태",
  })) as HTMLSelectElement;
  expect(attendance.value).toBe("LATE");
  expect(attendance.disabled).toBe(true);
  expect(detailReads).toBe(1);
  fireEvent.click(card);
  expect(screen.queryByRole("combobox", { name: "김학생 출석 상태" })).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "수업 일지 검색" }), {
    target: { value: " 국어 " },
  });
  fireEvent.click(screen.getByRole("button", { name: "검색" }));
  await waitFor(() => expect(requests.at(-1)?.get("keyword")).toBe("국어"));
  fireEvent.click(screen.getByRole("checkbox", { name: "내 일지만 보기" }));
  await waitFor(() => expect(requests.at(-1)?.get("mine")).toBe("true"));
  fireEvent.click(screen.getByRole("button", { name: "다음 페이지" }));
  await waitFor(() => expect(requests.at(-1)?.get("page")).toBe("1"));
});

it("keeps the list locked while refreshing a stored session", async () => {
  const refreshSession = vi.fn().mockResolvedValue(undefined);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  const { rerender } = render(
    <QueryClientProvider client={client}>
      <MobileJournalPage
        status="error"
        hasStoredToken={() => true}
        refreshSession={refreshSession}
      />
    </QueryClientProvider>,
  );
  expect(screen.getByText("로그인 상태를 확인하는 중입니다.")).toBeTruthy();
  expect(refreshSession).toHaveBeenCalledOnce();
  rerender(
    <QueryClientProvider client={client}>
      <MobileJournalPage
        status="unauthenticated"
        hasStoredToken={() => false}
        refreshSession={refreshSession}
      />
    </QueryClientProvider>,
  );
  expect(screen.getByRole("link", { name: "로그인하기" }).getAttribute("href")).toBe("/login");
  expect(screen.queryByRole("textbox", { name: "수업 일지 검색" })).toBeNull();
  expect(refreshSession).toHaveBeenCalledOnce();
});

it("reads the token again when the page rerenders independently", () => {
  const hasStoredToken = vi.fn(() => false);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <MobileJournalPage
        status="authenticated"
        hasStoredToken={hasStoredToken}
        refreshSession={vi.fn()}
      />
    </QueryClientProvider>,
  );
  const initialReads = hasStoredToken.mock.calls.length;
  fireEvent.change(screen.getByRole("textbox", { name: "수업 일지 검색" }), {
    target: { value: "국어" },
  });
  expect(hasStoredToken.mock.calls.length).toBeGreaterThan(initialReads);
});
