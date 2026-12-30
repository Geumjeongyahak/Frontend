import { expect, it } from "vitest";
import type { DailyStudentAttendanceStatus } from "../api/dailySchedule.dto";
import {
  dailyStudentAttendanceOptions,
  getDailyStudentAttendanceLabel,
  getDailyStudentAttendanceStatusOrDefault,
} from "./dailyStudentAttendance";

it("keeps the ordered student attendance options and labels", () => {
  expect(dailyStudentAttendanceOptions).toEqual([
    { value: "PRESENT", label: "출석" },
    { value: "LATE", label: "지각" },
    { value: "ABSENT", label: "결석" },
  ]);
  for (const { value, label } of dailyStudentAttendanceOptions) {
    expect(getDailyStudentAttendanceLabel(value)).toBe(label);
    expect(getDailyStudentAttendanceStatusOrDefault(value)).toBe(value);
  }
});

it("returns an empty label and defaults to absent for missing or unknown statuses", () => {
  for (const status of [undefined, null, "UNKNOWN" as DailyStudentAttendanceStatus]) {
    expect(getDailyStudentAttendanceLabel(status)).toBe("");
    expect(getDailyStudentAttendanceStatusOrDefault(status)).toBe("ABSENT");
  }
});
