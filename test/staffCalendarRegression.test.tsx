import "./setup";

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import StaffCalendarPage from "@/components/staff/calendar/StaffCalendarPage";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { setAccessToken } from "@/api/client/tokenStorage";

const mocks = vi.hoisted(() => ({
  session: { status: "authenticated", user: { role: "VOLUNTEER" } },
  error: vi.fn(),
}));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: () => mocks.session }));
vi.mock("@/components/staff/common/StaffSidebar", () => ({ default: () => null }));
vi.mock("react-toastify", () => ({ toast: { error: mocks.error } }));

const base = API_BASE_URL + "/api/v1";
let client: QueryClient;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.status = "authenticated";
  mocks.session.user.role = "VOLUNTEER";
  setAccessToken("synthetic-calendar-token");
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});

function renderCalendar(initialSelectedDate?: string) {
  return render(
    <QueryClientProvider client={client}>
      <StaffCalendarPage
        initialYear={2026}
        initialMonth={5}
        initialSelectedDate={initialSelectedDate}
      />
    </QueryClientProvider>,
  );
}

it.each([
  ["ADMIN", true],
  ["MANAGER", false],
  ["VOLUNTEER", false],
  ["GUEST", false],
])("%s views the calendar and changes months with admin controls=%s", async (role, canEdit) => {
  mocks.session.user.role = role;
  const ranges: URLSearchParams[] = [];
  server.use(
    http.get(base + "/events", ({ request }) => {
      ranges.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        content: [
          {
            id: 1,
            title: "📚 기관 행사",
            eventDate: "2026-05-13",
            startTime: "09:00:00",
            endTime: "10:00:00",
          },
        ],
        totalPages: 1,
      });
    }),
  );
  renderCalendar();
  const day = await screen.findByRole("button", { name: /2026년 5월 13일 1개 일정/ });
  expect(Boolean(screen.queryByRole("button", { name: "새 일정 추가" }))).toBe(canEdit);
  fireEvent.click(day);
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("기관 행사")).toBeTruthy();
  expect(dialog.getByText("09:00 - 10:00")).toBeTruthy();
  expect(Boolean(dialog.queryByRole("button", { name: "편집" }))).toBe(canEdit);
  fireEvent.click(dialog.getByRole("button", { name: "상세 일정 닫기" }));
  fireEvent.click(screen.getByRole("button", { name: "다음 달 보기" }));
  await screen.findByLabelText("2026년 6월 학사 일정");
  await waitFor(() => expect(ranges).toHaveLength(2));
  expect(Object.fromEntries(ranges[0])).toMatchObject({
    startDate: "2026-04-27",
    endDate: "2026-05-31",
    page: "0",
    size: "100",
  });
  expect(Object.fromEntries(ranges[1])).toMatchObject({
    startDate: "2026-06-01",
    endDate: "2026-07-05",
  });
  fireEvent.click(screen.getByRole("button", { name: "이전 달 보기" }));
  await screen.findByLabelText("2026년 5월 학사 일정");
});

it("admin retries failed create, update and delete without losing the selected day or draft", async () => {
  mocks.session.user.role = "ADMIN";
  let events: {
    id: number;
    title: string;
    eventDate: string;
    description?: string;
    startTime?: string;
    endTime?: string;
  }[] = [];
  const calls: { method: string; body?: unknown }[] = [];
  let creates = 0;
  let updates = 0;
  let deletes = 0;
  let reads = 0;
  server.use(
    http.get(base + "/events", () => {
      reads++;
      return HttpResponse.json({ content: events, totalPages: 1 });
    }),
    http.post(base + "/admin/events", async ({ request }) => {
      const body = (await request.json()) as Omit<(typeof events)[number], "id">;
      calls.push({ method: "POST", body });
      if (++creates === 1) return HttpResponse.json({}, { status: 500 });
      const event = { ...body, id: 7 };
      events = [event];
      return HttpResponse.json(event, { status: 201 });
    }),
    http.patch(base + "/admin/events/7", async ({ request }) => {
      const body = (await request.json()) as Partial<(typeof events)[number]>;
      calls.push({ method: "PATCH", body });
      if (++updates === 1) return HttpResponse.json({}, { status: 500 });
      events = [{ ...events[0], ...body }];
      return HttpResponse.json(events[0]);
    }),
    http.delete(base + "/admin/events/7", () => {
      calls.push({ method: "DELETE" });
      if (++deletes === 1) return HttpResponse.json({}, { status: 500 });
      events = [];
      return new HttpResponse(null, { status: 204 });
    }),
  );
  renderCalendar();
  fireEvent.click(await screen.findByRole("button", { name: "새 일정 추가" }));
  const create = within(screen.getByRole("dialog", { name: "새 일정 추가" }));
  const dates = create.getByText("기간 시작").parentElement!.querySelector("input")!;
  const end = create.getByText("기간 종료").parentElement!.querySelector("input")!;
  fireEvent.change(dates, { target: { value: "2026-05-13" } });
  fireEvent.change(end, { target: { value: "2026-05-13" } });
  fireEvent.change(create.getByPlaceholderText("일정 제목을 입력하세요."), {
    target: { value: "  기관 행사  " },
  });
  fireEvent.change(create.getByPlaceholderText("일정 내용을 입력하세요."), {
    target: { value: "  행사 설명  " },
  });
  fireEvent.click(create.getByRole("button", { name: "추가하기" }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("일정 추가에 실패했습니다."));
  expect((create.getByPlaceholderText("일정 제목을 입력하세요.") as HTMLInputElement).value).toBe(
    "  기관 행사  ",
  );
  fireEvent.click(create.getByRole("button", { name: "추가하기" }));
  const day = within(await screen.findByRole("dialog", { name: /5월 13일/ }));
  fireEvent.click(day.getByRole("button", { name: "편집" }));
  fireEvent.click(day.getByRole("button", { name: "수정" }));
  fireEvent.change(day.getByPlaceholderText("일정 제목을 입력하세요."), {
    target: { value: "수정 행사" },
  });
  fireEvent.click(day.getByRole("button", { name: "수정 완료" }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("일정 수정에 실패했습니다."));
  expect((day.getByPlaceholderText("일정 제목을 입력하세요.") as HTMLInputElement).value).toBe(
    "수정 행사",
  );
  fireEvent.click(day.getByRole("button", { name: "수정 완료" }));
  await day.findByText("수정 행사");
  fireEvent.click(day.getByRole("button", { name: "삭제" }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("일정 삭제에 실패했습니다."));
  expect(day.getByText("수정 행사")).toBeTruthy();
  fireEvent.click(day.getByRole("button", { name: "삭제" }));
  await day.findByText("등록된 상세 일정이 없습니다.");
  expect(calls).toEqual([
    {
      method: "POST",
      body: { title: "📌 기관 행사", description: "행사 설명", eventDate: "2026-05-13" },
    },
    {
      method: "POST",
      body: { title: "📌 기관 행사", description: "행사 설명", eventDate: "2026-05-13" },
    },
    {
      method: "PATCH",
      body: { title: "📌 수정 행사", description: "행사 설명", eventDate: "2026-05-13" },
    },
    {
      method: "PATCH",
      body: { title: "📌 수정 행사", description: "행사 설명", eventDate: "2026-05-13" },
    },
    { method: "DELETE" },
    { method: "DELETE" },
  ]);
  await waitFor(() => expect(reads).toBeGreaterThan(1));
}, 20000);

it.each(["loading", "unauthenticated", "error"])(
  "does not expose admin actions while session status is %s",
  async (status) => {
    mocks.session.status = status;
    mocks.session.user.role = "ADMIN";
    server.use(http.get(base + "/events", () => HttpResponse.json({ content: [], totalPages: 1 })));
    renderCalendar("2026-05-13");
    await screen.findByLabelText("2026년 5월 학사 일정");
    const dialog = within(screen.getByRole("dialog"));
    expect(screen.queryByRole("button", { name: "새 일정 추가" })).toBeNull();
    expect(dialog.queryByRole("button", { name: "편집" })).toBeNull();
  },
);
