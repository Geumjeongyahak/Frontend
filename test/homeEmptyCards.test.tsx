import "./setup";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { NoticeCard } from "@fsd/_pages/public/home";
import { EventPhotoCard } from "@fsd/_pages/public/home";
import { MeetingRecordsCard } from "@fsd/_pages/public/home";
import { HomeWeeklySchedulePanel as WeeklySchedulePanel } from "@fsd/_pages/public/home";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  useAuthSession: () => ({
    status: "authenticated",
    user: { name: "합성 교원", role: "GUEST", teacherAssignments: [] },
    refreshSession: async () => {},
  }),
}));

let client: QueryClient | undefined;
afterEach(() => {
  cleanup();
  client?.clear();
  client = undefined;
  vi.clearAllMocks();
});

it("keeps home cards usable when their lists are empty", async () => {
  const requests = { notice: 0, photo: 0, meeting: 0, event: 0 };
  server.use(
    http.get(API_BASE_URL + "/api/v1/posts", ({ request }) => {
      const type = new URL(request.url).searchParams.get("channelType");
      if (type === "NOTICE") requests.notice++;
      if (type === "EVENT") requests.photo++;
      return HttpResponse.json({ content: [] });
    }),
    http.get(API_BASE_URL + "/api/v1/channels", () =>
      HttpResponse.json([{ id: 3, channelType: "EVENT", isDefault: true }]),
    ),
    http.get(API_BASE_URL + "/api/v1/events", () => {
      requests.event++;
      return HttpResponse.json({ content: [], totalPages: 1 });
    }),
    http.get(API_BASE_URL + "/api/v1/meeting-records", () => {
      requests.meeting++;
      return HttpResponse.json({ content: [] });
    }),
  );
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <NoticeCard />
      <EventPhotoCard />
      <MeetingRecordsCard />
      <WeeklySchedulePanel />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("공지사항이 없습니다.")).toBeTruthy();
  expect(await screen.findByText("등록된 행사 사진이 없습니다.")).toBeTruthy();
  expect(await screen.findByText("교학 회의록이 없습니다.")).toBeTruthy();
  expect(screen.getAllByText("예정된 일정이 없습니다")).toHaveLength(7);
  expect(requests).toEqual({ notice: 1, photo: 1, meeting: 1, event: 1 });

  const card = (title: string) => screen.getByRole("heading", { name: title }).closest("section")!;
  fireEvent.click(within(card("공지사항")).getByRole("button", { name: "더보기" }));
  expect(navigation.push).toHaveBeenLastCalledWith("/staff/board?type=NOTICE");
  expect(within(card("행사 사진")).getByRole("link", { name: "더보기" }).getAttribute("href")).toBe(
    "/info/events",
  );
  fireEvent.click(within(card("교학회의록")).getByRole("button", { name: "더보기" }));
  expect(navigation.push).toHaveBeenLastCalledWith("/staff/archive/meeting-records");
  fireEvent.click(within(card("주간 일정")).getByRole("button", { name: "전체일정 보기" }));
  expect(navigation.push).toHaveBeenLastCalledWith("/staff/calendar");
});
