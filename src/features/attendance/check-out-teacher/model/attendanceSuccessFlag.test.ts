import { afterEach, expect, it, vi } from "vitest";
import {
  consumePendingAttendanceSuccessOverlay,
  markPendingAttendanceSuccessOverlay,
} from "./attendanceSuccessFlag";

const key = "mobile-home-attendance-success";
afterEach(() => {
  vi.unstubAllGlobals();
  window.sessionStorage.clear();
});

it.each(["attendance", "checkout"] as const)("consumes %s only once", (variant) => {
  markPendingAttendanceSuccessOverlay(variant);
  expect(window.sessionStorage.getItem(key)).toBe(variant);
  expect(consumePendingAttendanceSuccessOverlay()).toBe(variant);
  expect(consumePendingAttendanceSuccessOverlay()).toBeNull();
});

it("defaults to attendance and leaves invalid values untouched", () => {
  markPendingAttendanceSuccessOverlay();
  expect(consumePendingAttendanceSuccessOverlay()).toBe("attendance");
  window.sessionStorage.setItem(key, "invalid");
  expect(consumePendingAttendanceSuccessOverlay()).toBeNull();
  expect(window.sessionStorage.getItem(key)).toBe("invalid");
});

it("does nothing without a browser", () => {
  vi.stubGlobal("window", undefined);
  expect(() => markPendingAttendanceSuccessOverlay("checkout")).not.toThrow();
  expect(consumePendingAttendanceSuccessOverlay()).toBeNull();
});
