import "../../../test/setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http, delay } from "msw";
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

type Transaction = { id: number; vendorId: number; itemNames: string[]; amount: number };
type Charge = { vendorId: number; amount: number; kind: "charge" | "compensate"; failed: boolean };
let root: Root;
let client: QueryClient;
let container: HTMLDivElement;
let balances: Map<number, number>;
let transactions: Transaction[];
let charges: Charge[];
let status: string;
let confirmations: number;
let failVendor: number | null;
let topLevelOnly: boolean;

const base = API_BASE_URL + "/api/v1/admin";
const vendors = () =>
  Array.from(balances, ([id, balance]) => ({ id, name: "거래처 " + id, balance, isActive: true }));
const purchase = () => ({
  id: 42,
  title: "합성 구매",
  status,
  paymentType: "PREPAID",
  totalPrice: transactions.reduce((sum, transaction) => sum + transaction.amount, 0),
  items: transactions.map((transaction) => ({
    id: transaction.id,
    name: transaction.itemNames[0],
    quantity: 1,
    ...(topLevelOnly ? {} : { paymentType: "PREPAID" }),
  })),
  transactions,
});

beforeEach(() => {
  setAccessToken(VALID_ACCESS_TOKEN);
  balances = new Map([
    [7, 100],
    [8, 200],
  ]);
  transactions = [{ id: 1, vendorId: 7, itemNames: ["노트"], amount: 30 }];
  charges = [];
  status = "PURCHASED";
  confirmations = 0;
  failVendor = null;
  topLevelOnly = false;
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
    http.get(base + "/vendors", () => HttpResponse.json(vendors())),
    http.post(base + "/vendors/:id/charges", async ({ params, request }) => {
      const vendorId = Number(params.id);
      const body = (await request.json()) as { amount: number; memo: string };
      const kind = body.memo.includes("잔액 보정") ? "compensate" : "charge";
      const failed = kind === "charge" && failVendor === vendorId;
      charges.push({ vendorId, amount: body.amount, kind, failed });
      if (failed) {
        failVendor = null;
        return HttpResponse.json({ message: "충전 실패" }, { status: 500 });
      }
      balances.set(vendorId, (balances.get(vendorId) ?? 0) + body.amount);
      const result = vendors().find((vendor) => vendor.id === vendorId);
      // Ensure the later response for a repeated vendor arrives last.
      if (
        vendorId === 7 &&
        body.amount === 30 &&
        transactions.length === 2 &&
        transactions.every((transaction) => transaction.vendorId === 7) &&
        kind === "charge"
      ) {
        await delay(30);
      }
      return HttpResponse.json(result);
    }),
    http.patch(base + "/purchase-requests/42/confirm", () => {
      confirmations++;
      if (status !== "PURCHASED")
        return HttpResponse.json({ message: "이미 확인됨" }, { status: 409 });
      status = "CONFIRMED";
      for (const transaction of transactions) {
        balances.set(
          transaction.vendorId,
          (balances.get(transaction.vendorId) ?? 0) - transaction.amount,
        );
      }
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

async function waitForConfirmedPurchase() {
  await vi.waitFor(
    () => {
      expect(status).toBe("CONFIRMED");
      expect(client.isMutating()).toBe(0);
      expect(button("결제 확인").disabled).toBe(true);
    },
    { timeout: 5000 },
  );
}

async function waitForFailedConfirmation() {
  await vi.waitFor(
    () => {
      expect(client.isMutating()).toBe(0);
      expect(button("결제 확인").disabled).toBe(false);
    },
    { timeout: 5000 },
  );
}

async function rereadBalances() {
  return (await getVendors()).map(({ id, balance }) => [id, balance]);
}

it("같은 거래처 두 거래는 각각 충전하고 마지막 응답 잔액을 보정한다", async () => {
  transactions = [
    { id: 1, vendorId: 7, itemNames: ["노트"], amount: 20 },
    { id: 2, vendorId: 7, itemNames: ["펜"], amount: 30 },
  ];
  await openPurchase();
  await confirm();
  await waitForConfirmedPurchase();
  expect(charges).toEqual([
    { vendorId: 7, amount: 20, kind: "charge", failed: false },
    { vendorId: 7, amount: 30, kind: "charge", failed: false },
    { vendorId: 7, amount: 50, kind: "compensate", failed: false },
  ]);
  expect(confirmations).toBe(1);
  expect(await rereadBalances()).toEqual([
    [7, 150],
    [8, 200],
  ]);
});

it("여러 거래처 중 일부 충전 실패 후 재시도 시 성공한 거래처도 다시 충전한다", async () => {
  transactions = [
    { id: 1, vendorId: 7, itemNames: ["노트"], amount: 20 },
    { id: 2, vendorId: 8, itemNames: ["펜"], amount: 30 },
  ];
  failVendor = 8;
  await openPurchase();
  await confirm();
  await vi.waitFor(() => expect(charges).toHaveLength(2), { timeout: 5000 });
  await waitForFailedConfirmation();
  expect(confirmations).toBe(0);
  expect(await rereadBalances()).toEqual([
    [7, 120],
    [8, 200],
  ]);
  await confirm();
  await waitForConfirmedPurchase();
  expect(charges).toEqual([
    { vendorId: 7, amount: 20, kind: "charge", failed: false },
    { vendorId: 8, amount: 30, kind: "charge", failed: true },
    { vendorId: 7, amount: 20, kind: "charge", failed: false },
    { vendorId: 8, amount: 30, kind: "charge", failed: false },
    { vendorId: 7, amount: 20, kind: "compensate", failed: false },
    { vendorId: 8, amount: 30, kind: "compensate", failed: false },
  ]);
  expect(confirmations).toBe(1);
  expect(await rereadBalances()).toEqual([
    [7, 140],
    [8, 230],
  ]);
});

it("첫 충전 실패 후 재시도하면 확인은 한 번만 요청한다", async () => {
  failVendor = 7;
  await openPurchase();
  await confirm();
  await vi.waitFor(() => expect(charges).toHaveLength(1), { timeout: 5000 });
  await waitForFailedConfirmation();
  expect(confirmations).toBe(0);
  expect(await rereadBalances()).toEqual([
    [7, 100],
    [8, 200],
  ]);
  await confirm();
  await waitForConfirmedPurchase();
  expect(charges).toEqual([
    { vendorId: 7, amount: 30, kind: "charge", failed: true },
    { vendorId: 7, amount: 30, kind: "charge", failed: false },
    { vendorId: 7, amount: 30, kind: "compensate", failed: false },
  ]);
  expect(confirmations).toBe(1);
  expect(await rereadBalances()).toEqual([
    [7, 130],
    [8, 200],
  ]);
});

it("요청 최상위에만 선금 유형이 있으면 기존 화면은 선행 충전과 보정을 생략한다", async () => {
  topLevelOnly = true;
  await openPurchase();
  await confirm();
  await waitForConfirmedPurchase();
  expect(confirmations).toBe(1);
  expect(charges).toEqual([]);
  expect(await rereadBalances()).toEqual([
    [7, 70],
    [8, 200],
  ]);
});
