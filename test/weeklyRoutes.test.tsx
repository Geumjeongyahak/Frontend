import "./setup";
import { cleanup, render, screen, fireEvent, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi, describe } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import Teacher from "@/app/staff/class-management/weekly-schedule/page";
import Mobile from "@/app/(public)/schedule/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/schedule",
}));
const api = API_BASE_URL + "/api/v1/";
const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
});

for (const [name, Page] of [
  ["teacher", Teacher],
  ["mobile", Mobile],
] as const) {
  describe(name + " weekly timetable", () => {
    function open(signedIn = true) {
      if (signedIn) setAccessToken(VALID_ACCESS_TOKEN);
      const client = new QueryClient({ defaultOptions: { queries: { retry: 1, retryDelay: 0 } } });
      clients.push(client);
      server.use(
        http.get(api + "users/me", () => HttpResponse.json({ id: 7, role: "VOLUNTEER" })),
        http.get(api + "classrooms", () =>
          HttpResponse.json({
            content: [
              { id: 3, name: "기타반", type: "OTHER" },
              { id: 2, name: "주말반", type: "WEEKEND" },
              { id: 1, name: "주중반", type: "WEEKDAY" },
            ],
          }),
        ),
        http.get(api + "subjects", () =>
          HttpResponse.json([
            {
              id: 1,
              classroomId: 1,
              name: "주중수학",
              teacherName: "검증교원",
              dayOfWeek: "MONDAY",
              period: 1,
            },
            { id: 2, classroomId: 2, name: "주말국어", dayOfWeek: "SATURDAY", period: 1 },
            {
              id: 3,
              classroomId: 1,
              name: "비활성",
              dayOfWeek: "MONDAY",
              period: 2,
              isActive: false,
            },
          ]),
        ),
      );
      render(
        <QueryClientProvider client={client}>
          <Page />
        </QueryClientProvider>,
      );
      return client;
    }
    it("keeps signed-out queries idle", async () => {
      const client = open(false);
      await screen.findByText(
        name === "teacher" ? "로그인이 필요합니다." : "로그인이 필요한 메뉴입니다.",
      );
      expect(
        client
          .getQueryCache()
          .getAll()
          .every((q) => q.state.fetchStatus === "idle" && q.state.dataUpdatedAt === 0),
      ).toBe(true);
    });
    it("selects the correct classroom and refreshes only lessons when moving a week", async () => {
      const calls: string[] = [];
      server.use(
        http.get(api + "lessons", ({ request }) => {
          calls.push(new URL(request.url).search);
          return HttpResponse.json([]);
        }),
      );
      const client = open();
      const subject = await screen.findByText("주중수학");
      expect(screen.getByText("주말국어")).toBeTruthy();
      expect(screen.queryByText("기타반")).toBeNull();
      expect(screen.queryByText("비활성")).toBeNull();
      fireEvent.click(subject);
      const dialog = within(screen.getByRole("dialog"));
      expect(dialog.getByText(/검증교원/)).toBeTruthy();
      expect(dialog.getByText("주중수학")).toBeTruthy();
      fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
      expect(screen.queryByRole("dialog")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "다음 주" }));
      await vi.waitFor(() => expect(calls).toHaveLength(2));
      expect(calls[0]).not.toBe(calls[1]);
      for (const key of [
        ["classrooms", "list"],
        ["admin", "subjects", { classroomId: undefined }],
      ]) {
        expect(client.getQueryState(key)?.dataUpdateCount).toBe(1);
      }
    });
    it("retains the route-specific retry setting on a failed lesson query", async () => {
      let calls = 0;
      server.use(
        http.get(api + "lessons", () => {
          calls++;
          return HttpResponse.json({ message: "수업 조회 실패" }, { status: 500 });
        }),
      );
      open();
      await screen.findByRole("alert");
      expect(calls).toBe(name === "teacher" ? 2 : 1);
    });
  });
}
