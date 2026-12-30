import { expect, it, vi } from "vitest";
import { checkOut } from "./useCheckOut";

const mocks = vi.hoisted(() => ({ checkout: vi.fn() }));

vi.mock("@fsd/entities/learning/daily-schedule", () => ({
  checkOutTeacherAttendance: mocks.checkout,
}));

it("passes the schedule ID and returns the checkout result or error", async () => {
  const result = { dailyScheduleId: 31 };
  mocks.checkout.mockResolvedValueOnce(result);
  await expect(checkOut(31)).resolves.toBe(result);
  expect(mocks.checkout).toHaveBeenCalledWith({ dailyScheduleId: 31 });
  const error = new Error("퇴근 실패");
  mocks.checkout.mockRejectedValueOnce(error);
  await expect(checkOut(42)).rejects.toBe(error);
  expect(mocks.checkout).toHaveBeenLastCalledWith({ dailyScheduleId: 42 });
});
