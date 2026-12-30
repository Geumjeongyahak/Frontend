import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminVendorDialogs } from "./AdminVendorDialogs";

afterEach(cleanup);

it("거래처 잔액에서 추가 창을 열고 입력을 제출한다", () => {
  const submit = vi.fn(async () => {});
  function Harness() {
    const [isBalanceOpen, setIsBalanceOpen] = useState(true);
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [vendorForm, setVendorForm] = useState({ name: "", description: "" });
    return (
      <AdminVendorDialogs
        isBalanceOpen={isBalanceOpen}
        setIsBalanceOpen={setIsBalanceOpen}
        isCreateOpen={isCreateOpen}
        setIsCreateOpen={setIsCreateOpen}
        vendorsQuery={{
          data: [{ id: 1, name: "테스트 거래처", balance: 100 }],
          isLoading: false,
          isError: false,
        }}
        createVendorMutation={{ isPending: false }}
        vendorForm={vendorForm}
        setVendorForm={setVendorForm}
        closeCreate={() => setIsCreateOpen(false)}
        submitVendorForm={submit}
      />
    );
  }
  render(<Harness />);
  expect(screen.getByText("100원")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "거래처 추가" }));
  const submitButton = screen.getByRole("button", { name: "추가" });
  expect(submitButton.hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText("거래처명"), { target: { value: "새 거래처" } });
  fireEvent.click(submitButton);
  expect(submit).toHaveBeenCalledOnce();
});
