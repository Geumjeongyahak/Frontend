// @vitest-environment node
import { expect, it, vi } from "vitest";
import { openDatePicker as legacyOpenDatePicker } from "@/utils/datePicker";
import { openDatePicker } from "@fsd/shared/lib";

it("opens the native picker with the input as receiver when available", () => {
  expect(legacyOpenDatePicker).toBe(openDatePicker);
  const showPicker = vi.fn(function (this: unknown) {});
  const input = { showPicker } as unknown as HTMLInputElement;
  expect(() => openDatePicker(input)).not.toThrow();
  expect(showPicker).toHaveBeenCalledTimes(1);
  expect(showPicker.mock.contexts[0]).toBe(input);
});

it("tolerates missing inputs, unsupported pickers and browser restrictions without DOM globals", () => {
  const focus = vi.fn();
  expect(() => {
    openDatePicker(null);
    openDatePicker(undefined);
    openDatePicker({ focus } as unknown as HTMLInputElement);
    openDatePicker({
      showPicker: () => {
        throw new Error("restricted");
      },
    } as unknown as HTMLInputElement);
  }).not.toThrow();
  expect(focus).not.toHaveBeenCalled();
});
