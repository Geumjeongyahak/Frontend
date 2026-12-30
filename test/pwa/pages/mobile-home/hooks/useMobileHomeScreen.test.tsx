import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useMobileHomePageScreen as useMobileHomeScreen } from "@fsd/_pages/public/home";

const mocks = vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_ATTENDANCE_TARGET_LATITUDE", "35");
  vi.stubEnv("NEXT_PUBLIC_ATTENDANCE_TARGET_LONGITUDE", "129");
  vi.stubEnv("NEXT_PUBLIC_ATTENDANCE_TARGET_RADIUS_METERS", "100");
  return {
    getSchedule: vi.fn(),
    updateAttendance: vi.fn(),
    checkout: vi.fn(),
    lessons: vi.fn(),
    events: vi.fn(),
    navigate: vi.fn(),
    popup: vi.fn(),
    success: vi.fn(),
    error: vi.fn(),
  };
});

vi.mock("@fsd/entities/learning/daily-schedule", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/daily-schedule")>()),
  getDailyScheduleDetailIfExists: mocks.getSchedule,
  updateTeacherAttendance: mocks.updateAttendance,
  checkOutTeacherAttendance: mocks.checkout,
}));
vi.mock("@fsd/entities/learning/lesson", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/lesson")>()),
  getMyLessons: mocks.lessons,
}));
vi.mock("@fsd/entities/learning/event", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/learning/event")>()),
  getAllEvents: mocks.events,
}));
vi.mock("@fsd/_pages/public/home/model/useProtectedHomeNavigation", () => ({
  useProtectedHomeNavigation: () => ({
    isAuthenticated: true,
    isAuthLoading: false,
    user: { name: "교원" },
    navigateWhenAuthenticated: mocks.navigate,
  }),
}));
vi.mock("@fsd/entities/notification", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/notification")>()),
  useNotificationInbox: () => ({ unreadCount: 0 }),
}));
vi.mock("@fsd/widgets/learning/teacher-attendance-panel", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/widgets/learning/teacher-attendance-panel")>()),
  useAttendanceSuccessPopup: () => ({ show: mocks.popup, isVisible: false }),
}));
vi.mock("react-toastify", () => ({
  toast: { success: mocks.success, error: mocks.error },
}));

let client: QueryClient;
const originalGeo = Object.getOwnPropertyDescriptor(navigator, "geolocation");
const reset = vi.fn();
const requireJournal = vi.fn();

function locationSuccess(latitude = 35, longitude = 129) {
  const getCurrentPosition = vi.fn((success: PositionCallback) =>
    success({ coords: { latitude, longitude } } as GeolocationPosition),
  );
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
  return getCurrentPosition;
}

function open() {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useMobileHomeScreen(), { wrapper });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T18:30:00"));
  vi.resetAllMocks();
  mocks.lessons.mockResolvedValue([
    { lessonId: 11, classroomId: 3, classroomName: "장미반", startTime: "19:00" },
  ]);
  mocks.events.mockResolvedValue({ content: [] });
  mocks.getSchedule.mockResolvedValue({ dailyScheduleId: 31 });
  mocks.updateAttendance.mockResolvedValue({ dailyScheduleId: 31 });
  mocks.checkout.mockResolvedValue({ dailyScheduleId: 31 });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  client.clear();
  if (originalGeo) Object.defineProperty(navigator, "geolocation", originalGeo);
  else Reflect.deleteProperty(navigator, "geolocation");
  vi.useRealTimers();
});

it("allows check-in at the 30-minute boundary and refetches after success", async () => {
  const geo = locationSuccess();
  const { result } = open();
  await waitFor(() => expect(result.current.isAttendanceReady).toBe(true));
  const initialReads = mocks.getSchedule.mock.calls.length;
  act(() => result.current.completeAttendance({ reset }));
  await waitFor(() => expect(mocks.popup).toHaveBeenCalledWith("attendance"));
  expect(geo).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0,
  });
  expect(mocks.updateAttendance).toHaveBeenCalledWith(
    { dailyScheduleId: 31 },
    { status: "PRESENT", latitude: 35, longitude: 129 },
  );
  await waitFor(() => expect(mocks.getSchedule.mock.calls.length).toBeGreaterThan(initialReads));
});

it("blocks check-in before the time boundary", async () => {
  vi.setSystemTime(new Date("2026-12-14T18:29:59"));
  const geo = locationSuccess();
  const { result } = open();
  await waitFor(() => expect(result.current.todayLesson).toBeTruthy());
  expect(result.current.isAttendanceReady).toBe(false);
  act(() => result.current.completeAttendance({ reset }));
  expect(geo).not.toHaveBeenCalled();
  expect(mocks.updateAttendance).not.toHaveBeenCalled();
});

it("resets after location denial and permits a later successful attempt", async () => {
  const getCurrentPosition = vi.fn((_success: PositionCallback, failure: PositionErrorCallback) =>
    failure({ code: 1 } as GeolocationPositionError),
  );
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition },
  });
  const { result } = open();
  await waitFor(() => expect(result.current.isAttendanceReady).toBe(true));
  act(() => result.current.completeAttendance({ reset }));
  expect(mocks.error).toHaveBeenCalled();
  expect(reset).toHaveBeenCalledTimes(1);
  expect(mocks.updateAttendance).not.toHaveBeenCalled();
  await waitFor(() => expect(result.current.isAttendancePending).toBe(false));
  locationSuccess();
  act(() => result.current.completeAttendance({ reset }));
  await waitFor(() => expect(mocks.updateAttendance).toHaveBeenCalledTimes(1));
});

it("rejects a position outside the configured radius", async () => {
  locationSuccess(35.01, 129);
  const { result } = open();
  await waitFor(() => expect(result.current.isAttendanceReady).toBe(true));
  act(() => result.current.completeAttendance({ reset }));
  expect(reset).toHaveBeenCalled();
  expect(mocks.error).toHaveBeenCalled();
  expect(mocks.updateAttendance).not.toHaveBeenCalled();
});

it("allows retry after a check-in request fails", async () => {
  locationSuccess();
  mocks.updateAttendance.mockRejectedValueOnce(new Error("출근 실패"));
  const { result } = open();
  await waitFor(() => expect(result.current.isAttendanceReady).toBe(true));
  act(() => result.current.completeAttendance({ reset }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(mocks.popup).not.toHaveBeenCalled();
  await waitFor(() => expect(result.current.isAttendancePending).toBe(false));
  act(() => result.current.completeAttendance({ reset }));
  await waitFor(() => expect(mocks.popup).toHaveBeenCalledWith("attendance"));
  expect(mocks.updateAttendance).toHaveBeenCalledTimes(2);
});

it.each(["journal", "checked-out", "ready"] as const)(
  "rechecks the latest schedule before checkout: %s",
  async (state) => {
    mocks.getSchedule.mockResolvedValue({
      dailyScheduleId: 31,
      teacherAttendance: { status: "PRESENT" },
    });
    const { result } = open();
    await waitFor(() => expect(result.current.isCheckoutReady).toBe(true));
    mocks.getSchedule.mockResolvedValue({
      dailyScheduleId: 31,
      teacherAttendance: { status: "PRESENT", isCheckedOut: state === "checked-out" },
      lessons: [{ note: state === "ready" ? "작성한 일지" : "" }],
    });
    await act(async () =>
      result.current.completeCheckout({ reset, onRequireJournal: requireJournal }),
    );
    if (state === "journal") {
      expect(requireJournal).toHaveBeenCalledTimes(1);
      expect(mocks.checkout).not.toHaveBeenCalled();
      act(() => result.current.openCheckoutJournal());
      expect(mocks.navigate).toHaveBeenCalledWith("/journal/write");
    } else if (state === "checked-out") {
      expect(mocks.popup).toHaveBeenCalledWith("checkout");
      expect(mocks.checkout).not.toHaveBeenCalled();
    } else {
      await waitFor(() => expect(mocks.checkout).toHaveBeenCalledWith({ dailyScheduleId: 31 }));
      await waitFor(() => expect(mocks.popup).toHaveBeenCalledWith("checkout"));
    }
  },
);

// Known defect: refetch returns cached data on failure and checkout proceeds.
it.fails("does not check out when the latest schedule cannot be fetched", async () => {
  // A setup failure must make this expected-failure test fail as an unexpected pass.
  try {
    mocks.getSchedule.mockResolvedValue({
      dailyScheduleId: 31,
      teacherAttendance: { status: "PRESENT" },
      lessons: [{ note: "작성한 일지" }],
    });
    const { result } = open();
    await waitFor(() => expect(result.current.isCheckoutReady).toBe(true));
    const previousReads = mocks.getSchedule.mock.calls.length;
    mocks.getSchedule.mockRejectedValue(new Error("조회 실패"));
    await act(async () =>
      result.current.completeCheckout({ reset, onRequireJournal: requireJournal }),
    );
    expect(mocks.getSchedule.mock.calls.length).toBeGreaterThan(previousReads);
    expect(client.getQueryState(["mobile-home", "daily-schedule", 3, "2026-12-14"])?.status).toBe(
      "error",
    );
  } catch (error) {
    console.error(error);
    return;
  }
  expect(mocks.checkout).not.toHaveBeenCalled();
});

it("allows retry after a checkout request fails", async () => {
  mocks.getSchedule.mockResolvedValue({
    dailyScheduleId: 31,
    teacherAttendance: { status: "PRESENT" },
    lessons: [{ note: "작성한 일지" }],
  });
  mocks.checkout.mockRejectedValueOnce(new Error("퇴근 실패"));
  const { result } = open();
  await waitFor(() => expect(result.current.isCheckoutReady).toBe(true));
  await act(async () =>
    result.current.completeCheckout({ reset, onRequireJournal: requireJournal }),
  );
  await waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect(mocks.popup).not.toHaveBeenCalledWith("checkout");
  await waitFor(() => expect(result.current.isCheckoutPending).toBe(false));
  await act(async () =>
    result.current.completeCheckout({ reset, onRequireJournal: requireJournal }),
  );
  await waitFor(() => expect(mocks.popup).toHaveBeenCalledWith("checkout"));
  expect(mocks.checkout).toHaveBeenCalledTimes(2);
});
