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
const permission = { permissionCode: "user:manage:*" };
let client: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [],
  });
  setAccessToken(VALID_ACCESS_TOKEN);
  server.use(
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

async function openUser() {
  server.use(
    http.get(base + "/users", () =>
      HttpResponse.json({ content: [teacher], totalPages: 1, totalElements: 1 }),
    ),
    http.get(base + "/users/7", () => HttpResponse.json(teacher)),
    http.get(base + "/permission-registry", () =>
      HttpResponse.json([{ resourceCode: "user", actionCode: "manage", globalAllowed: true }]),
    ),
  );
  render(
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "사용자 관리" }));
  fireEvent.click(await screen.findByRole("row", { name: /가상교원/ }));
  const panel = await screen.findByLabelText("사용자 상세/수정");
  await waitFor(() =>
    expect(within(panel).getByRole("button", { name: "수정" })).toHaveProperty("disabled", false),
  );
  fireEvent.click(within(panel).getByRole("button", { name: "수정" }));
  return within(panel);
}

it("부서 해제 실패는 편집을 유지하고 재시도 때 수정과 해제를 다시 요청한다", async () => {
  const calls: unknown[] = [];
  let releases = 0;
  server.use(
    http.patch(base + "/users/7", async ({ request }) => {
      calls.push(["patch", await request.json()]);
      return HttpResponse.json({ ...teacher, role: "GUEST" });
    }),
    http.delete(base + "/users/7/department", () => {
      calls.push(["release"]);
      return ++releases === 1
        ? HttpResponse.json({ message: "해제 실패" }, { status: 500 })
        : new HttpResponse(null, { status: 204 });
    }),
  );
  const panel = await openUser();
  fireEvent.change(panel.getByLabelText("역할"), { target: { value: "GUEST" } });
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalled());
  expect(panel.getByLabelText("역할")).toHaveProperty("value", "GUEST");
  expect(panel.getByLabelText("부서")).toHaveProperty("value", "");
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("사용자를 수정했습니다."));
  expect(calls.map((entry) => (entry as unknown[])[0])).toEqual([
    "patch",
    "release",
    "patch",
    "release",
  ]);
  expect((calls[0] as unknown[])[1]).toMatchObject({ role: "GUEST" });
  expect((calls[0] as unknown[])[1]).not.toHaveProperty("departmentId");
}, 15000);

it("직접 권한 추가·제거 실패 후 재시도하고 목록을 갱신한다", async () => {
  let permissions: (typeof permission)[] = [];
  let adds = 0;
  let removes = 0;
  const calls: unknown[] = [];
  server.use(
    http.get(base + "/users/7/permissions", () => HttpResponse.json(permissions)),
    http.post(base + "/users/7/permissions", async ({ request }) => {
      calls.push(["add", await request.json()]);
      if (++adds === 1) return HttpResponse.json({}, { status: 500 });
      permissions = [permission];
      return HttpResponse.json(permissions);
    }),
    http.delete(base + "/users/7/permissions", async ({ request }) => {
      calls.push(["remove", await request.json()]);
      if (++removes === 1) return HttpResponse.json({}, { status: 500 });
      permissions = [];
      return HttpResponse.json(permissions);
    }),
  );
  const panel = await openUser();
  await waitFor(() =>
    expect(panel.getByRole("button", { name: "권한 추가" })).toHaveProperty("disabled", false),
  );
  fireEvent.click(panel.getByRole("button", { name: "권한 추가" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalledTimes(1));
  fireEvent.click(panel.getByRole("button", { name: "권한 추가" }));
  await waitFor(() =>
    expect(panel.getByRole("button", { name: "제거" })).toHaveProperty("disabled", false),
  );
  fireEvent.click(panel.getByRole("button", { name: "제거" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalledTimes(2));
  expect(panel.getByRole("button", { name: "제거" })).toBeTruthy();
  fireEvent.click(panel.getByRole("button", { name: "제거" }));
  await waitFor(() => expect(panel.queryByRole("button", { name: "제거" })).toBeNull());
  expect(calls).toEqual(["add", "add", "remove", "remove"].map((kind) => [kind, permission]));
}, 15000);

it("사용자 삭제 실패는 확인 창을 유지하고 재시도로 목록을 갱신한다", async () => {
  let deletes = 0;
  server.use(
    http.delete(base + "/users/7", () => {
      if (++deletes === 1) return HttpResponse.json({}, { status: 500 });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const panel = await openUser();
  fireEvent.click(panel.getByRole("button", { name: "취소" }));
  fireEvent.click(panel.getByRole("button", { name: "삭제" }));
  const dialog = within(await screen.findByRole("dialog", { name: "사용자 삭제" }));
  fireEvent.click(dialog.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalled());
  expect(dialog.getByText("삭제하시겠습니까?")).toBeTruthy();
  fireEvent.click(dialog.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "사용자 삭제" })).toBeNull());
  expect(notices.success).toHaveBeenCalledWith("사용자를 삭제했습니다.");
  expect(deletes).toBe(2);
}, 15000);

it("사용자 생성 실패는 입력을 유지하고 부서 선택에 따른 역할을 전송한다", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.post(base + "/users", async ({ request }) => {
      bodies.push(await request.json());
      return bodies.length === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json({ id: 8 });
    }),
  );
  const panel = await openUser();
  fireEvent.click(panel.getByRole("button", { name: "취소" }));
  fireEvent.click(panel.getByRole("button", { name: "사용자 상세 닫기" }));
  fireEvent.click(screen.getByRole("button", { name: "신규 생성" }));
  const dialog = within(await screen.findByRole("dialog", { name: "사용자 생성" }));
  const change = (label: string, value: string) =>
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  change("이름", " 새 교원 ");
  change("이메일", "new@example.invalid");
  change("비밀번호", "test-password");
  change("비밀번호 확인", "test-password");
  change("생년월일", "1990-01-01");
  change("역할", "GUEST");
  change("부서", "2");
  expect(dialog.getByLabelText("역할")).toHaveProperty("value", "VOLUNTEER");
  fireEvent.click(dialog.getByRole("button", { name: "생성" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalled());
  expect(dialog.getByLabelText("이름")).toHaveProperty("value", " 새 교원 ");
  fireEvent.click(dialog.getByRole("button", { name: "생성" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "사용자 생성" })).toBeNull());
  expect(bodies).toHaveLength(2);
  expect(bodies[0]).toMatchObject({
    name: "새 교원",
    email: "new@example.invalid",
    role: "VOLUNTEER",
    departmentId: 2,
    classroomId: null,
  });
  expect(bodies[1]).toEqual(bodies[0]);
}, 15000);
