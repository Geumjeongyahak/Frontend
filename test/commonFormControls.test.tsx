import { createRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FieldInput, FieldTextarea } from "@/components/common/FormField";
import { Button } from "@/components/common/VariantButton";
import {
  Button as SharedButton,
  FieldInput as SharedInput,
  FieldTextarea as SharedTextarea,
} from "@fsd/shared/ui";

afterEach(cleanup);

it("forwards input and textarea refs, values and disabled state", () => {
  const inputRef = createRef<HTMLInputElement>();
  const textareaRef = createRef<HTMLTextAreaElement>();
  const change = vi.fn();
  render(
    <>
      <FieldInput
        ref={inputRef}
        aria-label="제목"
        $tone="proposal"
        defaultValue="제목"
        onChange={change}
      />
      <FieldTextarea
        ref={textareaRef}
        aria-label="사유"
        disabled
        $tone="default"
        defaultValue="사유"
      />
    </>,
  );
  const input = screen.getByRole("textbox", { name: "제목" });
  const textarea = screen.getByRole("textbox", { name: "사유" });
  expect(inputRef.current).toBe(input);
  expect(textareaRef.current).toBe(textarea);
  expect(textarea).toHaveProperty("disabled", true);
  expect(getComputedStyle(input).background).toBe("rgb(255, 255, 255)");
  expect(getComputedStyle(textarea).resize).toBe("vertical");
  fireEvent.change(input, { target: { value: "변경" } });
  expect(change).toHaveBeenCalledOnce();
});

it("preserves button type, ref, disabled behavior and variant styling", () => {
  const ref = createRef<HTMLButtonElement>();
  const click = vi.fn();
  const { rerender } = render(
    <Button ref={ref} type="button" $variant="danger" disabled onClick={click}>
      삭제
    </Button>,
  );
  const button = screen.getByRole("button", { name: "삭제" });
  expect(ref.current).toBe(button);
  expect(button).toHaveProperty("type", "button");
  expect(button).toHaveProperty("disabled", true);
  expect(getComputedStyle(button).color).toBe("rgb(218, 58, 48)");
  fireEvent.click(button);
  expect(click).not.toHaveBeenCalled();
  rerender(
    <Button ref={ref} type="submit" $variant="edit" onClick={click}>
      수정
    </Button>,
  );
  expect(ref.current).toHaveProperty("type", "submit");
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  expect(click).toHaveBeenCalledOnce();
});

it("keeps legacy controls connected to the shared exports", () => {
  expect(Button).toBe(SharedButton);
  expect(FieldInput).toBe(SharedInput);
  expect(FieldTextarea).toBe(SharedTextarea);
});
