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
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: { id: 1, role: "ADMIN", permissions: [] },
    signOut: vi.fn(),
  }),
}));

const base = API_BASE_URL + "/api/v1";
const department = { id: 2, name: "교무부", description: "학사" };
const classroom = { id: 3, name: "벚꽃반", type: "WEEKDAY", description: "" };
let client: QueryClient;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [],
  });
  setAccessToken(VALID_ACCESS_TOKEN);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 60_000 }, mutations: { retry: false } },
  });
  server.use(
    http.get(base + "/departments", () => HttpResponse.json({ departments: [department] })),
    http.get(base + "/departments/2", () => HttpResponse.json(department)),
    http.get(base + "/classrooms", () => HttpResponse.json({ content: [classroom] })),
    http.get(base + "/classrooms/3", () => HttpResponse.json(classroom)),
    http.get(base + "/permission-registry", () =>
      HttpResponse.json([{ resourceCode: "user", actionCode: "manage", globalAllowed: true }]),
    ),
    http.get(base + "/admin/purchase-requests", () => HttpResponse.json({ content: [] })),
    http.get(base + "/*", () => HttpResponse.json([])),
  );
});

afterEach(() => {
  cleanup();
  client.clear();
  vi.unstubAllGlobals();
});

async function openSection(menu: string, row: string, panelLabel: string) {
  render(
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: menu }));
  fireEvent.click(await screen.findByRole("row", { name: new RegExp(row) }));
  return within(await screen.findByLabelText(panelLabel));
}

it("부서 권한 갱신 실패 후 입력을 유지하고 다시 조회해 저장한다", async () => {
  let reads = 0;
  const writes: unknown[] = [];
  let permissions = [{ permissionCode: "student:read:*", source: "MEMBER" }];
  server.use(
    http.get(base + "/departments/2", () => {
      reads++;
      return HttpResponse.json({ ...department, permissions });
    }),
    http.put(base + "/departments/2", async ({ request }) => {
      const body = (await request.json()) as {
        permissions: { permissionCode: string; roleType?: string }[];
      };
      writes.push(body);
      if (writes.length === 1) return HttpResponse.json({}, { status: 500 });
      permissions = body.permissions.map((p) => ({
        permissionCode: p.permissionCode,
        source: p.roleType ?? "MEMBER",
      }));
      return HttpResponse.json(department);
    }),
  );
  const panel = await openSection("부서 관리", "교무부", "부서 상세/수정");
  fireEvent.click(await panel.findByRole("button", { name: "수정" }));
  const add = await panel.findByRole("button", { name: "권한 추가" });
  await waitFor(() => expect(add).toHaveProperty("disabled", false));
  fireEvent.click(add);
  await waitFor(() => expect(notices.error).toHaveBeenCalled());
  expect(panel.getByText("부서 수정")).toBeTruthy();
  fireEvent.click(add);
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("부서 권한을 추가했습니다."));
  await waitFor(() => expect(panel.getAllByText("user:manage:*").length).toBeGreaterThan(1));
  expect(writes).toEqual(
    Array.from({ length: 2 }, () => ({
      permissions: [
        { permissionCode: "student:read:*", roleType: "MEMBER" },
        { permissionCode: "user:manage:*" },
      ],
    })),
  );
  expect(reads).toBeGreaterThanOrEqual(4);
}, 15000);

it("분반 수정 실패는 입력을 유지하고 성공 후 상세를 갱신한다", async () => {
  const writes: unknown[] = [];
  let current = { ...classroom };
  server.use(
    http.get(base + "/classrooms/3", () => HttpResponse.json(current)),
    http.get(base + "/classrooms", () => HttpResponse.json({ content: [current] })),
    http.patch(base + "/classrooms/3", async ({ request }) => {
      const body = (await request.json()) as typeof classroom;
      writes.push(body);
      if (writes.length === 1) return HttpResponse.json({}, { status: 500 });
      current = body;
      return HttpResponse.json(current);
    }),
  );
  const panel = await openSection("분반 관리", "벚꽃반", "분반 상세/수정");
  fireEvent.click(await panel.findByRole("button", { name: "수정" }));
  fireEvent.change(panel.getByLabelText("이름"), { target: { value: "새 분반" } });
  fireEvent.change(panel.getByLabelText("유형"), { target: { value: "WEEKEND" } });
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalled());
  expect(panel.getByLabelText("이름")).toHaveProperty("value", "새 분반");
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("분반을 수정했습니다."));
  expect(writes).toEqual(
    Array.from({ length: 2 }, () => ({ name: "새 분반", type: "WEEKEND", description: "" })),
  );
}, 15000);

it("부서 생성·수정·삭제 실패 후 재시도하며 소속 사용자 정보를 유지한다", async () => {
  let current = { ...department };
  const calls: Array<{ method: string; body?: unknown }> = [];
  let creates = 0;
  let updates = 0;
  let deletes = 0;
  server.use(
    http.get(base + "/departments", () => HttpResponse.json({ departments: [current] })),
    http.get(base + "/departments/2", () =>
      HttpResponse.json({
        ...current,
        users: [{ id: 7, name: "합성 교원", role: "VOLUNTEER" }],
        permissions: [],
      }),
    ),
    http.post(base + "/departments", async ({ request }) => {
      calls.push({ method: "POST", body: await request.json() });
      return ++creates === 1
        ? HttpResponse.json({}, { status: 500 })
        : HttpResponse.json({ id: 9, name: "신규부서", description: "설명" });
    }),
    http.put(base + "/departments/2", async ({ request }) => {
      const body = (await request.json()) as typeof department;
      calls.push({ method: "PUT", body });
      if (++updates === 1) return HttpResponse.json({}, { status: 500 });
      current = { ...current, ...body };
      return HttpResponse.json(current);
    }),
    http.delete(base + "/departments/2", () => {
      calls.push({ method: "DELETE" });
      return ++deletes === 1
        ? HttpResponse.json({}, { status: 500 })
        : new HttpResponse(null, { status: 204 });
    }),
  );
  render(
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "부서 관리" }));
  fireEvent.click(await screen.findByRole("button", { name: "신규 개설" }));
  const create = within(await screen.findByRole("dialog", { name: "부서 생성" }));
  fireEvent.change(create.getByLabelText("이름"), { target: { value: "신규부서" } });
  fireEvent.change(create.getByLabelText("설명"), { target: { value: "설명" } });
  fireEvent.click(create.getByRole("button", { name: "생성" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalledTimes(1));
  expect(create.getByLabelText("이름")).toHaveProperty("value", "신규부서");
  fireEvent.click(create.getByRole("button", { name: "생성" }));
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("부서를 생성했습니다."));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "부서 생성" })).toBeNull());

  fireEvent.click(await screen.findByRole("row", { name: /교무부/ }));
  const panel = within(await screen.findByLabelText("부서 상세/수정"));
  await panel.findByText("합성 교원");
  expect(panel.getByText("VOLUNTEER")).toBeTruthy();
  fireEvent.click(panel.getByRole("button", { name: "수정" }));
  fireEvent.change(panel.getByLabelText("이름"), { target: { value: "수정 부서" } });
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalledTimes(2));
  expect(panel.getByLabelText("이름")).toHaveProperty("value", "수정 부서");
  fireEvent.click(panel.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("부서를 수정했습니다."));
  await screen.findByRole("row", { name: /수정 부서/ });
  fireEvent.click(panel.getByRole("button", { name: "삭제" }));
  const confirm = within(await screen.findByRole("dialog", { name: "부서 삭제" }));
  fireEvent.click(confirm.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(notices.error).toHaveBeenCalledTimes(3));
  fireEvent.click(confirm.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(notices.success).toHaveBeenCalledWith("부서를 삭제했습니다."));
  await waitFor(() => expect(screen.queryByLabelText("부서 상세/수정")).toBeNull());
  expect(calls).toEqual([
    ...Array(2).fill({ method: "POST", body: { name: "신규부서", description: "설명" } }),
    ...Array(2).fill({ method: "PUT", body: { name: "수정 부서", description: "학사" } }),
    ...Array(2).fill({ method: "DELETE" }),
  ]);
}, 15000);
