import "./setup";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { NoticeCard } from "@fsd/_pages/public/home";
import { EventPhotoCard } from "@fsd/_pages/public/home";
import { MeetingRecordsCard } from "@fsd/_pages/public/home";
import { HomeWeeklySchedulePanel as WeeklySchedulePanel } from "@fsd/_pages/public/home";
import { DesktopHomePage } from "@fsd/_pages/public/home";
import { useAuthSession } from "@fsd/entities/organization/user";
import { setAccessToken } from "@/api/client/tokenStorage";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

dayjs.extend(isoWeek);
const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const notifications = vi.hoisted(() => ({ info: vi.fn(), refresh: vi.fn(async () => {}) }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  useAuthSession: vi.fn(),
}));
vi.mock("react-toastify", () => ({ toast: { info: notifications.info } }));

let client: QueryClient;
let meetingRequests: number;
const date = dayjs().startOf("isoWeek").format("YYYY-MM-DD");

function session(
  status: "loading" | "unauthenticated" | "authenticated" | "error",
  role = "GUEST",
) {
  vi.mocked(useAuthSession).mockReturnValue({
    status,
    user: status === "authenticated" ? { name: "합성 회원", role } : null,
    refreshSession: notifications.refresh,
    signOut: vi.fn(),
  } as ReturnType<typeof useAuthSession>);
}

beforeEach(() => {
  vi.clearAllMocks();
  meetingRequests = 0;
  session("unauthenticated");
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  server.use(
    http.get(API_BASE_URL + "/api/v1/posts", ({ request }) => {
      const type = new URL(request.url).searchParams.get("channelType");
      return HttpResponse.json({
        content:
          type === "NOTICE"
            ? [{ id: 10, channelId: 2, title: "합성 공지", createdAt: "2026-01-01T00:00:00Z" }]
            : [{ id: 20, title: "합성 행사", createdAt: "2026-01-02T00:00:00Z" }],
      });
    }),
    http.get(API_BASE_URL + "/api/v1/channels", () =>
      HttpResponse.json([{ id: 3, channelType: "EVENT", isDefault: true }]),
    ),
    http.get(API_BASE_URL + "/api/v1/events", () =>
      HttpResponse.json({
        content: [{ id: 30, title: "합성 일정", eventDate: date }],
        totalPages: 1,
      }),
    ),
    http.get(API_BASE_URL + "/api/v1/meeting-records", () => {
      meetingRequests++;
      return HttpResponse.json({ content: [{ id: 40, title: "합성 회의록" }] });
    }),
  );
});

afterEach(() => {
  cleanup();
  client.clear();
});

function mount() {
  return render(
    <QueryClientProvider client={client}>
      <NoticeCard />
      <EventPhotoCard />
      <MeetingRecordsCard />
      <WeeklySchedulePanel />
    </QueryClientProvider>,
  );
}

function card(title: string) {
  return screen.getByRole("heading", { name: title }).closest("section")!;
}

it("composes desktop cards with independent session hooks", () => {
  render(
    <QueryClientProvider client={client}>
      <DesktopHomePage />
    </QueryClientProvider>,
  );
  for (const title of ["로그인", "주간 일정", "공지사항", "교학회의록"]) {
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
  }
  expect(useAuthSession).toHaveBeenCalledTimes(3);
});

it("shows public notice and photo links while guarding meeting and calendar navigation", async () => {
  mount();
  expect((await screen.findByRole("link", { name: /합성 공지/ })).getAttribute("href")).toBe(
    "/staff/board/10?channelId=2&public=1",
  );
  expect((await screen.findByRole("link", { name: /합성 행사/ })).getAttribute("href")).toBe(
    "/info/events/20?channelId=3",
  );
  expect(screen.getByText("로그인이 필요합니다.")).toBeTruthy();
  expect(meetingRequests).toBe(0);
  fireEvent.click(within(card("교학회의록")).getByRole("button", { name: "더보기" }));
  expect(notifications.info).toHaveBeenCalledWith("로그인이 필요합니다.", {
    toastId: "home-login-required",
  });
  await waitFor(() => expect(navigation.push).toHaveBeenCalledWith("/login"), { timeout: 2000 });
  fireEvent.click(within(card("공지사항")).getByRole("button", { name: "더보기" }));
  expect(navigation.push).toHaveBeenCalledWith("/staff/board?type=NOTICE");
});

it.each(["ADMIN", "MANAGER", "VOLUNTEER", "GUEST"])(
  "opens authenticated home destinations for %s using the existing session guard",
  async (role) => {
    session("authenticated", role);
    mount();
    fireEvent.click(await screen.findByRole("button", { name: /합성 회의록/ }));
    expect(meetingRequests).toBeGreaterThan(0);
    expect(navigation.push).toHaveBeenCalledWith("/staff/archive/meeting-records/40");
    fireEvent.click(await screen.findByRole("button", { name: /합성 일정/ }));
    expect(navigation.push).toHaveBeenCalledWith("/staff/calendar?date=" + date);
    fireEvent.click(screen.getByRole("button", { name: "전체일정 보기" }));
    expect(navigation.push).toHaveBeenCalledWith("/staff/calendar");
  },
);

it.each(["loading", "error"] as const)(
  "does not redirect or fetch protected records while a stored session is %s",
  (status) => {
    setAccessToken(VALID_ACCESS_TOKEN);
    session(status);
    render(
      <QueryClientProvider client={client}>
        <MeetingRecordsCard />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "더보기" }));
    expect(navigation.push).not.toHaveBeenCalled();
    expect(notifications.info).not.toHaveBeenCalled();
    expect(notifications.refresh).toHaveBeenCalledTimes(status === "error" ? 1 : 0);
    expect(meetingRequests).toBe(0);
  },
);

it("shows card failures and does not fetch event posts without an event channel", async () => {
  session("authenticated");
  const eventPosts = vi.fn();
  server.use(
    http.get(API_BASE_URL + "/api/v1/channels", () => HttpResponse.json([])),
    http.get(API_BASE_URL + "/api/v1/posts", ({ request }) => {
      if (new URL(request.url).searchParams.get("channelType") === "EVENT") eventPosts();
      return HttpResponse.json({}, { status: 500 });
    }),
    http.get(API_BASE_URL + "/api/v1/meeting-records", () =>
      HttpResponse.json({}, { status: 500 }),
    ),
  );
  mount();
  expect(await screen.findByText("공지사항을 불러오지 못했습니다.")).toBeTruthy();
  expect(await screen.findByText("등록된 행사 사진이 없습니다.")).toBeTruthy();
  expect(await screen.findByText("교학 회의록을 불러오지 못했습니다.")).toBeTruthy();
  expect(eventPosts).not.toHaveBeenCalled();
});
