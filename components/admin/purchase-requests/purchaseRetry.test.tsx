import "../../../test/setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { getVendors } from "@/api/vendor/vendor.api";
import { useAuthSession } from "@/hooks/useAuthSession";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import AdminDashboardPage from "../AdminDashboardPage";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: vi.fn() }));

let root: Root;
let client: QueryClient;
let container: HTMLDivElement;
let balance: number;
let status: string;
let charges: number[];
let writes: string[];
let confirmations: number;
let failConfirm: boolean;
let failCompensation: boolean;

const base = API_BASE_URL + "/api/v1/admin";
const purchase = () => ({
  id: 42,
  title: "합성 구매",
  status,
  totalPrice: 30,
  items: [{ id: 1, name: "노트", quantity: 1, paymentType: "PREPAID" }],
  transactions: [{ id: 1, vendorId: 7, itemNames: ["노트"], amount: 30 }],
});
const vendor = () => ({ id: 7, name: "합성 거래처", balance, isActive: true });

beforeEach(() => {
  setAccessToken(VALID_ACCESS_TOKEN);
  balance = 100;
  status = "PURCHASED";
  charges = [];
  writes = [];
  confirmations = 0;
  failConfirm = false;
  failCompensation = false;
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
    http.get(API_BASE_URL + "/api/v1/permission-registry", () => HttpResponse.json([])),
    http.get(base + "/teacher-applications", () => HttpResponse.json({ content: [] })),
    http.get(base + "/purchase-requests", () =>
      HttpResponse.json({
        content: [purchase()],
        totalPages: 1,
        totalElements: 1,
        page: 0,
        size: 10,
      }),
    ),
    http.get(base + "/purchase-requests/42", () => HttpResponse.json(purchase())),
    http.get(base + "/vendors", () => HttpResponse.json([vendor()])),
    http.post(base + "/vendors/7/charges", async ({ request }) => {
      const body = (await request.json()) as { amount: number; memo: string };
      writes.push(body.memo.includes("잔액 보정") ? "compensate" : "charge");
      if (failCompensation && body.memo.includes("잔액 보정")) {
        failCompensation = false;
        return HttpResponse.json({ message: "보정 실패" }, { status: 500 });
      }
      charges.push(body.amount);
      balance += body.amount;
      return HttpResponse.json(vendor());
    }),
    http.patch(base + "/purchase-requests/42/confirm", () => {
      writes.push("confirm");
      confirmations++;
      if (failConfirm) {
        failConfirm = false;
        return HttpResponse.json({ message: "확인 실패" }, { status: 500 });
      }
      if (status !== "PURCHASED") {
        return HttpResponse.json({ message: "이미 확인됨" }, { status: 409 });
      }
      status = "CONFIRMED";
      balance -= 30;
      return HttpResponse.json(purchase());
    }),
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
});

function button(label: string) {
  const found = Array.from(container.querySelectorAll("button")).find(
    (item) => item.textContent?.trim() === label,
  );
  if (!found) throw new Error("Button missing: " + label);
  return found;
}

async function openPurchase() {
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
      const found = Array.from(container.querySelectorAll("tr")).find((item) =>
        item.textContent?.includes("합성 구매"),
      );
      if (!found) throw new Error("Purchase missing");
      return found;
    },
    { timeout: 5000 },
  );
  row.click();
  await vi.waitFor(() => expect(button("결제 확인").disabled).toBe(false), { timeout: 5000 });
}

async function confirm() {
  button("결제 확인").click();
  await vi.waitFor(() => expect(container.querySelector('[role="dialog"]')).not.toBeNull());
  button("확인").click();
}

it("confirms a prepaid purchase and rereads the compensated vendor balance", async () => {
  await openPurchase();
  await confirm();
  await vi.waitFor(() => expect(charges).toEqual([30, 30]), { timeout: 5000 });
  await vi.waitFor(() => expect(button("결제 확인").disabled).toBe(true), { timeout: 5000 });
  expect(confirmations).toBe(1);
  expect(writes).toEqual(["charge", "confirm", "compensate"]);
  expect((await getVendors())[0].balance).toBe(130);
});

it("records the existing duplicate charge when confirmation fails and is retried", async () => {
  failConfirm = true;
  await openPurchase();
  await confirm();
  await vi.waitFor(() => expect(confirmations).toBe(1), { timeout: 5000 });
  await vi.waitFor(() => expect(button("결제 확인").disabled).toBe(false), { timeout: 5000 });
  expect((await getVendors())[0].balance).toBe(130);
  await confirm();
  await vi.waitFor(() => expect(charges).toEqual([30, 30, 30]), { timeout: 5000 });
  expect(confirmations).toBe(2);
  expect(writes).toEqual(["charge", "confirm", "charge", "confirm", "compensate"]);
  expect((await getVendors())[0].balance).toBe(160);
});

it("records a failed compensation after confirmation and a rejected retry", async () => {
  failCompensation = true;
  await openPurchase();
  await confirm();
  await vi.waitFor(() => expect(status).toBe("CONFIRMED"), { timeout: 5000 });
  await vi.waitFor(() => expect(button("결제 확인").disabled).toBe(false), { timeout: 5000 });
  expect((await getVendors())[0].balance).toBe(100);
  await confirm();
  await vi.waitFor(() => expect(confirmations).toBe(2), { timeout: 5000 });
  expect(charges).toEqual([30, 30]);
  expect(writes).toEqual(["charge", "confirm", "compensate", "charge", "confirm"]);
  expect((await getVendors())[0].balance).toBe(130);
});
