import "./setup";

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import AdminDashboardPage from "@/components/admin/AdminDashboardPage";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const notices = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: notices, ToastContainer: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 1, role: "ADMIN", permissions: [] },
    signOut: vi.fn(),
  }),
}));

const base = API_BASE_URL + "/api/v1";
const teacher = {
  id: 7,
  name: "가상교원",
  email: "teacher@example.invalid",
  role: "VOLUNTEER",
  departmentId: 2,
  classroomId: 3,
};
let persisted: typeof teacher;
let client: QueryClient;
let pages: string[];

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [],
  });
  setAccessToken(VALID_ACCESS_TOKEN);
  persisted = { ...teacher };
  pages = [];
  server.use(
    http.get(base + "/users", ({ request }) => {
      pages.push(new URL(request.url).searchParams.get("page") ?? "");
      return HttpResponse.json({ content: [persisted], totalPages: 3, totalElements: 25 });
    }),
    http.get(base + "/users/7", () => HttpResponse.json(persisted)),
    http.get(base + "/permission-registry", () =>
      HttpResponse.json([{ resourceCode: "user", actionCode: "manage", globalAllowed: true }]),
    ),
    http.get(base + "/departments", () =>
      HttpResponse.json({ departments: [{ id: 2, name: "교무부" }] }),
    ),
    http.get(base + "/classrooms", () =>
      HttpResponse.json({ content: [{ id: 3, name: "벚꽃반" }] }),
    ),
    http.get(base + "/admin/purchase-requests", () => HttpResponse.json({ content: [] })),
    http.get(base + "/*", () => HttpResponse.json([])),
  );
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

async function showUsers() {
  fireEvent.click(await screen.findByRole("button", { name: "사용자 관리" }));
  await screen.findByRole("row", { name: /가상교원/ });
}

async function selectUser() {
  fireEvent.click(await screen.findByRole("row", { name: /가상교원/ }));
  const panel = within(await screen.findByLabelText("사용자 상세/수정"));
  await waitFor(() =>
    expect(panel.getByRole("button", { name: "수정" })).toHaveProperty("disabled", false),
  );
  return panel;
}

function renderDashboard() {
  render(
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>,
  );
}

it("메뉴 이동은 선택·편집·삭제 확인을 초기화하고 검색어와 페이지를 유지한다", async () => {
  const writes = vi.fn(() => HttpResponse.json({}));
  server.use(http.patch(base + "/users/7", writes), http.delete(base + "/users/7", writes));
  renderDashboard();
  await showUsers();
  fireEvent.change(screen.getByPlaceholderText("이름 검색"), { target: { value: "가상" } });
  fireEvent.click(await screen.findByRole("button", { name: "2" }));
  await waitFor(() => expect(pages).toContain("1"));
  let panel = await selectUser();
  fireEvent.click(panel.getByRole("button", { name: "수정" }));
  fireEvent.change(panel.getByLabelText("이름"), { target: { value: "미저장 이름" } });

  fireEvent.click(screen.getByRole("button", { name: "부서 관리" }));
  await showUsers();
  expect(screen.queryByLabelText("사용자 상세/수정")).toBeNull();
  expect(screen.getByPlaceholderText("이름 검색")).toHaveProperty("value", "가상");
  expect(screen.getByRole("button", { name: "2" }).getAttribute("aria-current")).toBe("page");
  panel = await selectUser();
  fireEvent.click(panel.getByRole("button", { name: "수정" }));
  expect(panel.getByLabelText("이름")).toHaveProperty("value", "가상교원");
  fireEvent.click(panel.getByRole("button", { name: "취소" }));
  fireEvent.click(panel.getByRole("button", { name: "삭제" }));
  await screen.findByRole("dialog", { name: "사용자 삭제" });

  fireEvent.click(screen.getByRole("button", { name: "부서 관리" }));
  await showUsers();
  expect(screen.queryByRole("dialog", { name: "사용자 삭제" })).toBeNull();
  expect(screen.queryByLabelText("사용자 상세/수정")).toBeNull();
  expect(screen.getByPlaceholderText("이름 검색")).toHaveProperty("value", "가상");
  expect(screen.getByRole("button", { name: "2" }).getAttribute("aria-current")).toBe("page");
  expect(writes).not.toHaveBeenCalled();
}, 15000);

it("수정 실패 후에는 서버 값과 편집 입력을 구분하고 같은 입력으로 재시도한다", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.patch(base + "/users/7", async ({ request }) => {
      const body = await request.json();
      bodies.push(body);
      if (bodies.length === 1) return HttpResponse.json({}, { status: 500 });
      persisted = { ...persisted, name: "수정교원" };
      return HttpResponse.json(persisted);
    }),
  );
  renderDashboard();
  await showUsers();
  const panel = await selectUser();
  fireEvent.click(panel.getByRole("button", { name: "수정" }));
  fireEvent.change(panel.getByLabelText("이름"), { target: { value: "수정교원" } });
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalled());
  expect(persisted.name).toBe("가상교원");
  expect(panel.getByLabelText("이름")).toHaveProperty("value", "수정교원");
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("사용자를 수정했습니다."));
  await screen.findByRole("row", { name: /수정교원/ });
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toMatchObject({ name: "수정교원" });
  expect(bodies[1]).toEqual(bodies[0]);
}, 15000);
