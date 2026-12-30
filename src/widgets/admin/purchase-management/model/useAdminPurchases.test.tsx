import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { createVendor, vendorQueryKeys } from "@fsd/entities/vendor";
import { useAdminPurchases } from "./useAdminPurchases";

vi.mock("@fsd/entities/vendor", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/vendor")>()),
  createVendor: vi.fn(),
}));

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
  vi.clearAllMocks();
});

function openHook() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  clients.push(client);
  const notifySuccess = vi.fn();
  const notifyError = vi.fn();
  const invalidateDashboard = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook(
    () => useAdminPurchases({ enabled: false, notifySuccess, notifyError, invalidateDashboard }),
    { wrapper },
  );
  return { ...hook, client, notifySuccess, notifyError };
}

it("does not clear a new vendor form when a previous tab's submission completes", async () => {
  let complete!: () => void;
  vi.mocked(createVendor).mockReturnValueOnce(
    new Promise((resolve) => {
      complete = () => resolve({ id: 1, name: "이전" });
    }),
  );
  const { result, client, notifySuccess } = openHook();
  const invalidate = vi.spyOn(client, "invalidateQueries");
  act(() => {
    result.current.setIsVendorCreateModalOpen(true);
    result.current.setVendorForm({ name: " 이전 ", description: " 설명 " });
  });
  let pending!: Promise<void>;
  act(() => {
    pending = result.current.submitVendorForm();
  });
  await waitFor(() =>
    expect(createVendor).toHaveBeenCalledWith({ name: "이전", description: "설명" }),
  );
  act(() => {
    result.current.resetVendorForm();
    result.current.setIsVendorCreateModalOpen(true);
    result.current.setVendorForm({ name: "새 입력", description: "" });
  });
  await act(async () => {
    complete();
    await pending;
  });
  expect(result.current.isVendorCreateModalOpen).toBe(true);
  expect(result.current.vendorForm.name).toBe("새 입력");
  expect(notifySuccess).toHaveBeenCalledOnce();
  expect(invalidate).toHaveBeenCalledWith({ queryKey: vendorQueryKeys.list() });
});

it("keeps the vendor form after a failed submission", async () => {
  vi.mocked(createVendor).mockRejectedValueOnce(new Error("실패"));
  const { result, notifyError } = openHook();
  act(() => {
    result.current.setIsVendorCreateModalOpen(true);
    result.current.setVendorForm({ name: "거래처", description: "" });
  });
  await act(async () => {
    await result.current.submitVendorForm();
  });
  expect(result.current.isVendorCreateModalOpen).toBe(true);
  expect(result.current.vendorForm.name).toBe("거래처");
  expect(notifyError).toHaveBeenCalledOnce();
});
