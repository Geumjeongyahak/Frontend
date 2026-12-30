import { describe, expect, it, vi } from "vitest";

import {
  getKstTodayIsoDate,
  getKstTodayShortDate,
  getLessonExchangeExpiresDateForApi,
  isValidIsoDate,
  parseKoreanShortDateToIsoDate,
} from "@/utils/kstShortDate";

describe("kstShortDate", () => {
  it("parses yy.mm.dd to ISO date", () => {
    expect(parseKoreanShortDateToIsoDate("26.06.01")).toBe("2026-06-01");
    expect(parseKoreanShortDateToIsoDate(" 26.06.01 ")).toBe("2026-06-01");
    expect(parseKoreanShortDateToIsoDate("bad")).toBeNull();
  });

  it("validates strict ISO date input", () => {
    expect(isValidIsoDate("2026-06-07")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-6-07")).toBe(false);
  });

  it("sends expiresDate only when it precedes the lesson date", () => {
    expect(getLessonExchangeExpiresDateForApi("", "2026-06-10")).toBeUndefined();
    expect(getLessonExchangeExpiresDateForApi("2026-06-10", "2026-06-10")).toBeUndefined();
    expect(getLessonExchangeExpiresDateForApi("2026-06-11", "2026-06-10")).toBeUndefined();
    expect(getLessonExchangeExpiresDateForApi("2026-06-09", "2026-06-10")).toBe("2026-06-09");
    expect(getLessonExchangeExpiresDateForApi("2026-02-29", "2026-06-10")).toBeUndefined();
  });
});

it("uses the Korean calendar across UTC midnight boundaries", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date("2026-12-31T14:59:59Z"));
    expect(getKstTodayIsoDate()).toBe("2026-12-31");
    expect(getKstTodayShortDate()).toBe("26.12.31");
    vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
    expect(getKstTodayIsoDate()).toBe("2027-01-01");
    expect(getKstTodayShortDate()).toBe("27.01.01");
  } finally {
    vi.useRealTimers();
  }
});
