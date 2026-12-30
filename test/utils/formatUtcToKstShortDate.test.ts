import { expect, it } from "vitest";
import {
  formatUtcToKstDatetimeLocalInput,
  formatUtcToKstShortDate,
  formatUtcToKstShortDateTime,
} from "@/utils/formatUtcToKstShortDate";

it("formats timestamps on either side of KST midnight", () => {
  expect(formatUtcToKstShortDate("2026-12-31T14:59:59Z")).toBe("26.12.31");
  expect(formatUtcToKstShortDate("2026-12-31T15:00:00Z")).toBe("27.01.01");
  expect(formatUtcToKstShortDateTime("2026-12-31T15:01:00Z")).toBe("27.01.01 00:01");
  expect(formatUtcToKstDatetimeLocalInput("2026-12-31T15:01:00Z")).toBe("2027-01-01T00:01");
});

it.each([undefined, "", "invalid"])("handles absent or invalid date %s", (value) => {
  expect(formatUtcToKstShortDate(value)).toBe("00.00.00");
  expect(formatUtcToKstShortDateTime(value)).toBe("");
  expect(formatUtcToKstDatetimeLocalInput(value)).toBe("");
});
