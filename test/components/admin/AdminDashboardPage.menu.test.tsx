import "@/test/setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { flushSync } from "react-dom";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@fsd/shared/api/http";
import { useAuthSession } from "@fsd/_app/session";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import AdminDashboardPage from "@fsd/_app/routes/admin-dashboard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@fsd/_app/session", () => ({ useAuthSession: vi.fn() }));

const teacher = { id: 41, name: "가상교원", email: "teacher@example.invalid", role: "TEACHER" };
const base = API_BASE_URL + "/api/v1";
let root: Root;
let container: HTMLDivElement;
let client: QueryClient;
let userQueries: URLSearchParams[];

beforeEach(() => {
  setAccessToken(VALID_ACCESS_TOKEN);
  userQueries = [];
  server.use(
    http.get(base + "/users", ({ request }) => {
      userQueries.push(new URL(request.url).searchParams);
      return HttpResponse.json({ content: [teacher], totalPages: 2, totalElements: 2 });
    }),
    http.get(base + "/users/41", () => HttpResponse.json(teacher)),
    http.get(base + "/users/41/permissions", () => HttpResponse.json([])),
    http.get(base + "/permission-registry", () => HttpResponse.json([])),
    http.get(base + "/admin/purchase-requests", () => HttpResponse.json({ content: [] })),
    http.get(base + "/admin/teacher-applications", () => HttpResponse.json({ content: [] })),
  );
  vi.mocked(useAuthSession).mockReturnValue({
    status: "authenticated",
    user: { role: "ADMIN", permissions: [] },
    refreshSession: vi.fn(),
    signOut: vi.fn(),
  });
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [],
  });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
  flushSync(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AdminDashboardPage />
      </QueryClientProvider>,
    ),
  );
});

afterEach(() => {
  flushSync(() => root.unmount());
  client.clear();
  container.remove();
  vi.unstubAllGlobals();
});

function button(text: string) {
  const found = Array.from(container.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === text,
  );
  if (!found) throw new Error("Button missing: " + text);
  return found;
}
function click(element: HTMLElement) {
  flushSync(() => element.click());
}
function search() {
  const input = container.querySelector<HTMLInputElement>('input[placeholder="이름 검색"]');
  if (!input) throw new Error("Search missing");
  return input;
}
function fill(input: HTMLInputElement, value: string) {
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function openUser() {
  const row = await vi.waitFor(() => {
    const found = Array.from(container.querySelectorAll<HTMLTableRowElement>("tbody tr")).find(
      (r) => r.textContent?.includes(teacher.name),
    );
    if (!found) throw new Error("Synthetic user missing");
    return found;
  });
  click(row);
  await vi.waitFor(() => expect(button("수정")).toBeDefined());
}

it.each(["수정", "삭제"])(
  "retains search and page and closes %s when changing menus",
  async (action) => {
    click(button("사용자 관리"));
    await vi.waitFor(() => expect(container.textContent).toContain(teacher.name));
    fill(search(), teacher.name);
    await vi.waitFor(() =>
      expect(userQueries.some((p) => p.get("name") === teacher.name && p.get("page") === "0")).toBe(
        true,
      ),
    );
    click(button("2"));
    await vi.waitFor(() =>
      expect(userQueries.some((p) => p.get("name") === teacher.name && p.get("page") === "1")).toBe(
        true,
      ),
    );
    await openUser();
    click(button(action));
    if (action === "수정")
      await vi.waitFor(() => expect(container.textContent).toContain("사용자 수정"));
    else
      await vi.waitFor(() =>
        expect(container.querySelector('[role="dialog"]')?.textContent).toContain(
          "삭제하시겠습니까",
        ),
      );
    click(button("부서 관리"));
    await vi.waitFor(() => expect(container.textContent).toContain("부서 관리"));
    click(button("사용자 관리"));
    await vi.waitFor(() => expect(search().value).toBe(teacher.name));
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("2");
    expect(container.querySelector('[aria-label="사용자 상세/수정"]')).toBeNull();
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).not.toContain("사용자 수정");
    await openUser();
    expect(container.textContent).toContain("사용자 상세");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  },
);

it("resets the page on search and stores only the selected menu", async () => {
  click(button("사용자 관리"));
  await vi.waitFor(() => expect(container.textContent).toContain(teacher.name));
  click(button("2"));
  await vi.waitFor(() =>
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("2"),
  );
  fill(search(), teacher.name);
  await vi.waitFor(() =>
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe("1"),
  );
  expect(window.sessionStorage.getItem("admin-active-menu")).toBe("users");
  click(button("대시보드"));
  expect(window.sessionStorage.getItem("admin-active-menu")).toBe("dashboard");
  click(button("사용자 관리"));
  expect(search().value).toBe(teacher.name);
});

it.each([
  ["users", "사용자 관리"],
  ["invalid-menu", "대시보드"],
])("restores only a valid stored menu on reload: %s", async (stored, title) => {
  click(button("부서 관리"));
  window.sessionStorage.setItem("admin-active-menu", stored);
  flushSync(() => root.unmount());

  class ReloadNavigation {
    type = "reload";
  }
  vi.stubGlobal("PerformanceNavigationTiming", ReloadNavigation);
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [new ReloadNavigation()],
  });
  root = createRoot(container);
  flushSync(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AdminDashboardPage />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() =>
    expect(Array.from(container.querySelectorAll("h1")).some((h) => h.textContent === title)).toBe(
      true,
    ),
  );
  if (stored === "users") expect(search().value).toBe("");
});

it("keeps the post title filter across menu changes and requests the first page", async () => {
  click(button("게시글 관리"));
  function titleSearch() {
    const input = container.querySelector<HTMLInputElement>('input[placeholder="제목 검색"]');
    if (!input) throw new Error("Post search missing");
    return input;
  }
  fill(titleSearch(), "가상공고");
  await vi.waitFor(() =>
    expect(
      client
        .getQueryCache()
        .findAll({ queryKey: ["admin", "posts"] })
        .some(({ queryKey }) => {
          const filters = queryKey[2] as { page?: number; title?: string; size?: number };
          return filters?.title === "가상공고" && filters.page === 0 && filters.size === 11;
        }),
    ).toBe(true),
  );
  click(button("대시보드"));
  click(button("게시글 관리"));
  expect(titleSearch().value).toBe("가상공고");
  expect(container.querySelector('[aria-label="게시글 상세/수정"]')).toBeNull();
});

it("ignores a stored menu on direct navigation", async () => {
  window.sessionStorage.setItem("admin-active-menu", "users");
  flushSync(() => root.unmount());
  root = createRoot(container);
  flushSync(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AdminDashboardPage />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container.querySelector("h1")?.textContent).toBe("대시보드"));
  expect(container.querySelector('input[placeholder="이름 검색"]')).toBeNull();
});

it("does not request protected data while restoring a menu without access", async () => {
  flushSync(() => root.unmount());
  client.clear();
  userQueries.length = 0;
  window.sessionStorage.setItem("admin-active-menu", "users");
  class ReloadNavigation {
    type = "reload";
  }
  vi.stubGlobal("PerformanceNavigationTiming", ReloadNavigation);
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [new ReloadNavigation()],
  });
  vi.mocked(useAuthSession).mockReturnValue({
    status: "loading",
    user: null,
    refreshSession: vi.fn(),
    signOut: vi.fn(),
  });
  root = createRoot(container);
  flushSync(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AdminDashboardPage />
      </QueryClientProvider>,
    ),
  );
  await vi.waitFor(() => expect(container.textContent).not.toContain("사용자 검색"));
  expect(userQueries).toHaveLength(0);
  expect(container.querySelector("h1")).toBeNull();
  vi.mocked(useAuthSession).mockReturnValue({
    status: "authenticated",
    user: { role: "TEACHER", permissions: [] },
    refreshSession: vi.fn(),
    signOut: vi.fn(),
  });
  flushSync(() =>
    root.render(
      <QueryClientProvider client={client}>
        <AdminDashboardPage />
      </QueryClientProvider>,
    ),
  );
  expect(container.querySelector("h1")).toBeNull();
  expect(userQueries).toHaveLength(0);
});

it("hydrates the server dashboard before restoring the reload menu", async () => {
  flushSync(() => root.unmount());
  window.sessionStorage.setItem("admin-active-menu", "users");
  class ReloadNavigation {
    type = "reload";
  }
  vi.stubGlobal("PerformanceNavigationTiming", ReloadNavigation);
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [new ReloadNavigation()],
  });
  client.clear();
  const app = (
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>
  );
  container.innerHTML = renderToString(app);
  expect(container.querySelector("h1")?.textContent).toBe("대시보드");
  const errors: unknown[] = [];
  root = hydrateRoot(container, app, { onRecoverableError: (error) => errors.push(error) });
  await vi.waitFor(() => expect(container.querySelector("h1")?.textContent).toBe("사용자 관리"));
  expect(errors).toEqual([]);
});
it("does not restore a second time after storage changes", async () => {
  flushSync(() => root.unmount());
  window.sessionStorage.setItem("admin-active-menu", "users");
  class ReloadNavigation {
    type = "reload";
  }
  vi.stubGlobal("PerformanceNavigationTiming", ReloadNavigation);
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [new ReloadNavigation()],
  });
  root = createRoot(container);
  const app = (
    <QueryClientProvider client={client}>
      <AdminDashboardPage />
    </QueryClientProvider>
  );
  flushSync(() => root.render(app));
  await vi.waitFor(() => expect(container.querySelector("h1")?.textContent).toBe("사용자 관리"));
  window.sessionStorage.setItem("admin-active-menu", "departments");
  flushSync(() => {
    window.dispatchEvent(
      new StorageEvent("storage", { key: "admin-active-menu", newValue: "departments" }),
    );
    root.render(
      <QueryClientProvider client={client}>
        <AdminDashboardPage />
      </QueryClientProvider>,
    );
  });
  expect(container.querySelector("h1")?.textContent).toBe("사용자 관리");
});
