import "./setup";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getAccessToken, setAccessToken } from "@/api/client/tokenStorage";
import { AdminDashboardPage } from "@fsd/_pages/admin/dashboard";
import StaffSidebar from "@/components/staff/common/StaffSidebar";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => "/staff/class-management/weekly-schedule",
}));

const base = API_BASE_URL + "/api/v1";
let client: QueryClient;
let protectedRequests: number;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  protectedRequests = 0;
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  server.use(
    http.get(base + "/users", () => {
      protectedRequests++;
      return HttpResponse.json({ content: [], totalPages: 0, totalElements: 0 });
    }),
    http.get(base + "/admin/purchase-requests", () => {
      protectedRequests++;
      return HttpResponse.json({ content: [], totalPages: 0, totalElements: 0 });
    }),
    http.get(base + "/*", () => {
      protectedRequests++;
      return HttpResponse.json([]);
    }),
  );
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

function renderAccess() {
  return render(
    <QueryClientProvider client={client}>
      <StaffSidebar mode="expanded" />
      <AdminDashboardPage />
    </QueryClientProvider>,
  );
}

function userResponse(role: string) {
  server.use(
    http.get(base + "/users/me", () =>
      HttpResponse.json({ id: 7, name: "합성 사용자", role, permissions: [] }),
    ),
  );
}

it.each(["ADMIN", "MANAGER"])(
  "%s sees the admin menu and can enter the dashboard",
  async (role) => {
    setAccessToken(VALID_ACCESS_TOKEN);
    userResponse(role);
    renderAccess();
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "대시보드" }).getAttribute("href")).toBe("/admin"),
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "사용자 관리" })).toBeTruthy());
    await waitFor(() => expect(protectedRequests).toBeGreaterThan(0));
    expect(navigation.replace).not.toHaveBeenCalled();
  },
);

it("a regular user is denied the dashboard and sees no admin menu", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  userResponse("TEACHER");
  renderAccess();
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/admin/access-denied"));
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
  expect(screen.queryByRole("button", { name: "사용자 관리" })).toBeNull();
  expect(protectedRequests).toBe(0);
});

it("without a token the dashboard redirects to login", async () => {
  renderAccess();
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login?returnTo=/admin"));
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
  expect(protectedRequests).toBe(0);
});

it("a session error hides admin access and redirects to login", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  server.use(http.get(base + "/users/me", () => HttpResponse.json({}, { status: 500 })));
  renderAccess();
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login?returnTo=/admin"));
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
  expect(protectedRequests).toBe(0);
});

it("loading keeps admin access hidden until the session resolves", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get(base + "/users/me", async () => {
      await pending;
      return HttpResponse.json({ id: 7, role: "TEACHER" });
    }),
  );
  renderAccess();
  try {
    expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
    expect(screen.queryByRole("button", { name: "사용자 관리" })).toBeNull();
    expect(navigation.replace).not.toHaveBeenCalled();
    expect(protectedRequests).toBe(0);
  } finally {
    release();
  }
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/admin/access-denied"));
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
});

it("logs out from the dashboard and returns home", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  userResponse("ADMIN");
  renderAccess();
  const logoutButton = await screen.findByRole("button", { name: "로그아웃" });
  fireEvent.click(logoutButton);
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/"));
  expect(getAccessToken()).toBeNull();
});
