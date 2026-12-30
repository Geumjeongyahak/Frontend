import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { BoardDropdown as LegacyBoardDropdown } from "@fsd/shared/ui/board-dropdown";
import { BoardDropdown } from "@fsd/shared/ui/board-dropdown";

afterEach(cleanup);

const options = [
  { label: "전체", value: "all" },
  { label: "선금", value: "prepaid" },
] as const;

function Controlled({ disabled = false }: { disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState<"all" | "prepaid">("prepaid");
  return (
    <BoardDropdown
      label="결제 유형"
      options={options}
      value={value}
      disabled={disabled}
      isOpen={open}
      onToggle={() => setOpen((current) => !current)}
      onSelect={(next) => {
        setValue(next);
        setOpen(false);
      }}
      width="wide"
    />
  );
}

it("선택 상태와 메뉴 표시, 선택 후 닫힘을 유지한다", () => {
  render(<Controlled />);
  const trigger = screen.getByRole("button", { name: "선금" });
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(trigger.getAttribute("aria-haspopup")).toBe("listbox");
  fireEvent.click(trigger);
  const list = screen.getByRole("listbox", { name: "결제 유형" });
  expect(list).toBeTruthy();
  expect(screen.getByRole("option", { name: "선금" }).getAttribute("aria-selected")).toBe("true");
  fireEvent.click(screen.getByRole("option", { name: "전체" }));
  expect(screen.queryByRole("listbox")).toBeNull();
  expect(screen.getByRole("button", { name: "전체" }).getAttribute("aria-expanded")).toBe("false");
});

it("바깥 마우스 입력만 닫고 기존 포커스와 키보드 동작을 유지한다", () => {
  render(<Controlled />);
  const trigger = screen.getByRole("button", { name: "선금" });
  trigger.focus();
  fireEvent.click(trigger);
  const option = screen.getByRole("option", { name: "전체" });
  option.focus();
  expect(document.activeElement).toBe(option);
  fireEvent.mouseDown(option);
  fireEvent.keyDown(option, { key: "Escape" });
  expect(screen.getByRole("listbox")).toBeTruthy();
  fireEvent.mouseDown(document.body);
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("비활성화된 버튼은 열리지 않고 제어 상태를 임의 변경하지 않는다", () => {
  const toggle = vi.fn();
  render(
    <BoardDropdown
      label="유형"
      options={options}
      value="all"
      disabled
      isOpen={false}
      onToggle={toggle}
      onSelect={vi.fn()}
    />,
  );
  const trigger = screen.getByRole("button", { name: "전체" }) as HTMLButtonElement;
  expect(trigger.disabled).toBe(true);
  fireEvent.click(trigger);
  expect(toggle).not.toHaveBeenCalled();
  expect(screen.queryByRole("listbox")).toBeNull();
});

it("기존 경로는 Shared 드롭다운을 재노출한다", () => {
  expect(LegacyBoardDropdown).toBe(BoardDropdown);
});
