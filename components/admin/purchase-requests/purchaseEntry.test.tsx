import "../../../test/setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { useAuthSession } from "@/hooks/useAuthSession";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import AdminDashboardPage from "../AdminDashboardPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: vi.fn() }));

const base = API_BASE_URL + "/api/v1";
const created = vi.fn();
const reviewed = vi.fn();
let root: Root;
let client: QueryClient;
let container: HTMLDivElement;
let status: string;
const originalTiming = Object.getOwnPropertyDescriptor(window.performance, "getEntriesByType");

const purchase = () => ({ id: 42, title: "합성 구매 요청", status, items: [], transactions: [] });

beforeEach(() => {
  status = "PENDING";
  created.mockReset();
  reviewed.mockReset();
  setAccessToken(VALID_ACCESS_TOKEN);
  vi.mocked(useAuthSession).mockReturnValue({
    status: "authenticated",
    user: { role: "ADMIN", permissions: [] },
    refreshSession: vi.fn(),
    signOut: vi.fn(),
  } as ReturnType<typeof useAuthSession>);
  vi.stubGlobal("PerformanceNavigationTiming", class {});
  Object.defineProperty(window.performance, "getEntriesByType", {
    configurable: true,
    value: () => [],
  });
  server.use(
    http.get(base + "/permission-registry", () => HttpResponse.json([])),
    http.get(base + "/admin/teacher-applications", () => HttpResponse.json({ content: [] })),
    http.get(base + "/admin/purchase-requests", () =>
      HttpResponse.json({
        content: [purchase()],
        totalPages: 1,
        totalElements: 1,
        page: 0,
        size: 10,
      }),
    ),
    http.get(base + "/admin/purchase-requests/42", () => HttpResponse.json(purchase())),
    http.post(base + "/admin/purchase-requests", () => {
      created("admin");
      return HttpResponse.json({}, { status: 500 });
    }),
    http.post(base + "/purchase-requests", () => {
      created("requester");
      return HttpResponse.json({}, { status: 500 });
    }),
    ...(["approve", "reject"] as const).map((action) =>
      http.patch(base + "/admin/purchase-requests/42/" + action, async ({ request }) => {
        reviewed(action, await request.json());
        status = action === "approve" ? "APPROVED" : "REJECTED";
        return HttpResponse.json(purchase());
      }),
    ),
  );
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } });
});

afterEach(() => {
  root.unmount();
  client.clear();
  container.remove();
  vi.unstubAllGlobals();
  if (originalTiming) Object.defineProperty(window.performance, "getEntriesByType", originalTiming);
  else Reflect.deleteProperty(window.performance, "getEntriesByType");
});

function button(label: string, scope: ParentNode = container) {
  const found = Array.from(scope.querySelectorAll("button")).find(
    (b) => b.textContent?.trim() === label,
  );
  if (!found) throw new Error("Button missing: " + label);
  return found;
}

it.each(["approve", "reject"] as const)(
  "keeps purchase review available without a creation action: %s",
  async (action) => {
    flushSync(() =>
      root.render(
        <QueryClientProvider client={client}>
          <AdminDashboardPage />
        </QueryClientProvider>,
      ),
    );
    button("결제 요청 관리").click();
    const row = await vi.waitFor(
      () => {
        const found = Array.from(container.querySelectorAll<HTMLTableRowElement>("tbody tr")).find(
          (r) => r.textContent?.includes("합성 구매 요청"),
        );
        if (!found) throw new Error("Purchase missing");
        return found;
      },
      { timeout: 5000 },
    );
    const section = row.closest("section")!;
    expect(section.textContent).toContain("결제 요청 목록");
    expect(
      Array.from(section.querySelectorAll("button")).some((b) =>
        /(?:구매|결제).*(?:작성|등록|생성)|새.*요청/.test(b.textContent ?? ""),
      ),
    ).toBe(false);
    row.click();
    await vi.waitFor(() => expect(button("승인").disabled).toBe(false), { timeout: 5000 });
    expect(button("반려").disabled).toBe(false);
    expect(button("결제 확인").disabled).toBe(true);
    expect(button("삭제").disabled).toBe(false);
    if (action === "approve") button("승인").click();
    else {
      button("반려").click();
      const input = await vi.waitFor(() => {
        const found = container.querySelector<HTMLInputElement>("aside input");
        if (!found) throw new Error("Rejection note missing");
        return found;
      });
      expect(button("확인").disabled).toBe(true);
      flushSync(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
          input,
          "합성 반려 사유",
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await vi.waitFor(() => expect(button("확인").disabled).toBe(false));
      button("확인").click();
    }
    const dialog = await vi.waitFor(() => {
      const found = container.querySelector('[role="dialog"]');
      if (!found) throw new Error("Confirmation missing");
      return found;
    });
    button("확인", dialog).click();
    await vi.waitFor(() => expect(reviewed).toHaveBeenCalledTimes(1), { timeout: 5000 });
    expect(reviewed).toHaveBeenCalledWith(action, {
      note: action === "approve" ? "승인합니다." : "합성 반려 사유",
    });
    await vi.waitFor(() => expect(button("승인").disabled).toBe(true), { timeout: 5000 });
    await vi.waitFor(
      () => {
        const updated = Array.from(
          container.querySelectorAll<HTMLTableRowElement>("tbody tr"),
        ).find((r) => r.textContent?.includes("합성 구매 요청"));
        expect(updated?.textContent).toContain(action === "approve" ? "승인" : "반려");
        expect(reviewed).toHaveBeenCalledTimes(1);
      },
      { timeout: 5000 },
    );
    expect(created).not.toHaveBeenCalled();
  },
);
