import { expect, it } from "vitest";
import { formatPhone } from "@/utils/formatPhone";

it("formats 10 and 11 digits and preserves other input", () => {
  expect(formatPhone("01012345678")).toBe("010-1234-5678");
  expect(formatPhone("010-123-4567")).toBe("010-123-4567");
  expect(formatPhone("123")).toBe("123");
  expect(formatPhone(null)).toBe("");
  expect(formatPhone()).toBe("");
});
