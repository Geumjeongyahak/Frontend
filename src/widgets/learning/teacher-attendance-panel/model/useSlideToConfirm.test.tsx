import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AttendanceCheckoutModal } from "../ui/AttendanceCheckoutModal";
import { useSlideToConfirm } from "./useSlideToConfirm";

const originalCapture = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "setPointerCapture");

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0,
    width: 148,
  } as DOMRect);
  Object.defineProperty(HTMLElement.prototype, "setPointerCapture", {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  if (originalCapture)
    Object.defineProperty(HTMLElement.prototype, "setPointerCapture", originalCapture);
  else Reflect.deleteProperty(HTMLElement.prototype, "setPointerCapture");
});

function pointer(target: Element | Window, type: string, id: number, clientX: number) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
  Object.defineProperty(event, "pointerId", { value: id });
  fireEvent(target, event);
}

function Slider({
  disabled,
  confirm,
}: {
  disabled: boolean;
  confirm: (controls: { reset: () => void }) => void;
}) {
  const { trackRef, startDrag, progress, isDragging } = useSlideToConfirm({
    disabled,
    onConfirm: confirm,
  });
  return (
    <button ref={trackRef} onPointerDown={startDrag}>
      {progress} / {String(isDragging)}
    </button>
  );
}

it("confirms at the threshold, ignores other pointers and resets on request", () => {
  const confirm = vi.fn();
  render(<Slider disabled={false} confirm={confirm} />);
  const track = screen.getByRole("button");
  pointer(track, "pointerdown", 1, 24);
  pointer(window, "pointermove", 2, 124);
  pointer(window, "pointerup", 2, 124);
  expect(track.textContent).toBe("0 / true");
  pointer(window, "pointermove", 1, 105);
  pointer(window, "pointerup", 1, 105);
  expect(confirm).not.toHaveBeenCalled();
  expect(track.textContent).toBe("0 / false");
  pointer(track, "pointerdown", 3, 24);
  pointer(window, "pointermove", 3, 106);
  pointer(window, "pointerup", 3, 106);
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(track.textContent).toBe("0.82 / false");
  const controls = confirm.mock.calls[0][0] as { reset: () => void };
  // Reset is invoked by the consumer after the confirmation completes.
  act(() => controls.reset());
  expect(track.textContent).toBe("0 / false");
});

it("does not start when disabled and preserves pointer cancellation behavior", () => {
  const confirm = vi.fn();
  const view = render(<Slider disabled confirm={confirm} />);
  const track = screen.getByRole("button");
  pointer(track, "pointerdown", 1, 106);
  pointer(window, "pointerup", 1, 106);
  expect(confirm).not.toHaveBeenCalled();
  expect(track.textContent).toBe("0 / false");
  view.rerender(<Slider disabled={false} confirm={confirm} />);
  pointer(track, "pointerdown", 2, 24);
  pointer(window, "pointermove", 2, 106);
  pointer(window, "pointercancel", 2, 106);
  expect(confirm).toHaveBeenCalledTimes(1);
});

it("cancels on backdrop or cancel and confirms only on the confirm button", () => {
  const cancel = vi.fn();
  const confirm = vi.fn();
  render(<AttendanceCheckoutModal onCancel={cancel} onConfirm={confirm} />);
  const dialog = screen.getByRole("dialog");
  fireEvent.mouseDown(dialog);
  expect(cancel).not.toHaveBeenCalled();
  fireEvent.mouseDown(dialog.parentElement!);
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(cancel).toHaveBeenCalledTimes(2);
  expect(confirm).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  expect(confirm).toHaveBeenCalledTimes(1);
});
