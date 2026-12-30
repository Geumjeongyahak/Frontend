import "./setup";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import AdminDashboardPage from "@/components/admin/AdminDashboardPage";
import { setAccessToken } from "@/api/client/tokenStorage";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: "authenticated", user: { role: "ADMIN", permissions: [] } }),
}));
vi.mock("react-toastify", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
  ToastContainer: () => null,
}));

let client: QueryClient;
afterEach(() => {
  cleanup();
  client?.clear();
});

it("채널 생성과 수정 실패 후 입력을 유지하고 재시도한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const base = API_BASE_URL + "/api/v1";
  const calls: unknown[] = [];
  let channel = {
    id: 9,
    name: "테스트 채널",
    channelType: "NOTICE",
    accessLevel: "READ_WRITE",
    isActive: true,
  };
  let creates = 0;
  let updates = 0;
  server.use(
    http.get(base + "/admin/purchase-requests", () => HttpResponse.json({ content: [] })),
    http.get(base + "/admin/teacher-applications", () => HttpResponse.json({ content: [] })),
    http.get(base + "/admin/absence-requests", () => HttpResponse.json({ content: [] })),
    http.get(base + "/admin/lesson-exchange-requests", () => HttpResponse.json({ content: [] })),
    http.get(base + "/users", () => HttpResponse.json({ content: [] })),
    http.get(base + "/classrooms", () => HttpResponse.json({ content: [] })),
    http.get(base + "/channels", () => HttpResponse.json(creates >= 2 ? [channel] : [])),
    http.get(base + "/channels/9", () => HttpResponse.json(channel)),
    http.post(base + "/channels", async ({ request }) => {
      calls.push(await request.json());
      return ++creates === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json(channel, { status: 201 });
    }),
    http.get(base + "/*", () => HttpResponse.json([])),
    http.put(base + "/channels/9", async ({ request }) => {
      calls.push(await request.json());
      if (++updates === 1) return HttpResponse.json({}, { status: 500 });
      channel = { ...channel, name: "수정 채널", isActive: false };
      return HttpResponse.json(channel);
    }),
  );
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60000 }, mutations: { retry: false } },
  });
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  render(
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>,
  );
  try {
    fireEvent.click(await screen.findByRole("button", { name: "채널 관리" }));
    fireEvent.click(screen.getByRole("button", { name: "신규 개설" }));
    const dialog = screen.getByRole("dialog", { name: "채널 생성" });
    const name = screen.getByLabelText("이름");
    fireEvent.change(name, { target: { value: "  테스트 채널  " } });
    fireEvent.click(screen.getByRole("button", { name: "생성" }));
    await waitFor(() => expect(creates).toBe(1));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "생성" }).hasAttribute("disabled")).toBe(false),
    );
    expect((name as HTMLInputElement).value).toBe("  테스트 채널  ");
    fireEvent.click(screen.getByRole("button", { name: "생성" }));
    await waitFor(() => expect(dialog.isConnected).toBe(false));
    fireEvent.click(await screen.findByRole("row", { name: /테스트 채널/ }));
    const panel = await screen.findByLabelText("채널 상세/수정");
    const { within } = await import("@testing-library/react");
    const ui = within(panel);
    fireEvent.click(await ui.findByRole("button", { name: "수정" }));
    fireEvent.change(ui.getByLabelText("이름"), { target: { value: "수정 채널" } });
    fireEvent.click(ui.getByLabelText("활성"));
    fireEvent.click(ui.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(updates).toBe(1));
    await waitFor(() =>
      expect(ui.getByRole("button", { name: "저장" }).hasAttribute("disabled")).toBe(false),
    );
    expect((ui.getByLabelText("이름") as HTMLInputElement).value).toBe("수정 채널");
    fireEvent.click(ui.getByRole("button", { name: "저장" }));
    await waitFor(() => expect(ui.getByRole("button", { name: "수정" })).toBeTruthy());
    expect(calls[0]).toMatchObject({ name: "테스트 채널", isActive: true });
    expect(calls[1]).toEqual(calls[0]);
    expect(calls[2]).toMatchObject({ name: "수정 채널", isActive: false });
    expect(calls[3]).toEqual(calls[2]);
  } finally {
    vi.unstubAllGlobals();
  }
}, 20000);
