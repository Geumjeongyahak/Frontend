import "./setup";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import TeacherApplyFormPage from "@/components/apply/TeacherApplyFormPage";
import TeacherApplyStatusPage from "@/components/apply/TeacherApplyStatusPage";
import { useAuthSession } from "@/hooks/useAuthSession";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { setAccessToken } from "@/api/client/tokenStorage";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: vi.fn() }));

let client: QueryClient | undefined;
afterEach(() => {
  cleanup();
  client?.clear();
  navigation.replace.mockClear();
});

function mount(page: React.ReactNode) {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
}

it("keeps the form hidden while loading and redirects on session error", async () => {
  vi.mocked(useAuthSession).mockReturnValue({ status: "loading", user: null } as ReturnType<
    typeof useAuthSession
  >);
  mount(<TeacherApplyFormPage />);
  expect(screen.queryByRole("button", { name: "제출" })).toBeNull();
  expect(navigation.replace).not.toHaveBeenCalled();
  vi.mocked(useAuthSession).mockReturnValue({ status: "error", user: null } as ReturnType<
    typeof useAuthSession
  >);
  mount(<TeacherApplyStatusPage />);
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  expect(screen.queryByText("지원 현황이 없습니다.")).toBeNull();
});

it("shows a query failure instead of an empty application list", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  vi.mocked(useAuthSession).mockReturnValue({ status: "authenticated", user: null } as ReturnType<
    typeof useAuthSession
  >);
  server.use(
    http.get(API_BASE_URL + "/api/v1/teacher-applications/me", () =>
      HttpResponse.json({}, { status: 500 }),
    ),
  );
  mount(<TeacherApplyStatusPage />);
  expect((await screen.findByRole("alert")).textContent).toContain(
    "지원 현황을 불러오지 못했습니다.",
  );
  expect(screen.queryByText("지원 현황이 없습니다.")).toBeNull();
});
