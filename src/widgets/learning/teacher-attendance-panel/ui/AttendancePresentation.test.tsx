import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AttendanceSection } from "./AttendanceSection";
import { AttendanceSuccessOverlay } from "./AttendanceSuccessOverlay";
import { useAttendanceSuccessPopup } from "../model/useAttendanceSuccessPopup";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function sectionProps() {
  return {
    isAuthLoading: false,
    isAuthenticated: true,
    classroomName: "장미반",
    title: "오늘 수업",
    guide: "안내",
    sliderMode: "attendance" as const,
    isReady: true,
    isPending: false,
    isCompleted: false,
    progress: 0,
    isDragging: false,
    showNoClassCard: false,
    trackRef: { current: null },
    onSliderStart: vi.fn(),
  };
}

it("renders authentication and no-class states before the slider", () => {
  const props = sectionProps();
  const { rerender } = render(<AttendanceSection {...props} isAuthLoading />);
  expect(screen.queryByRole("button")).toBeNull();
  rerender(<AttendanceSection {...props} isAuthenticated={false} />);
  expect(screen.getByText("로그인 후 이용해 주세요")).toBeTruthy();
  rerender(<AttendanceSection {...props} showNoClassCard />);
  expect(screen.getByText("오늘은 수업이 없습니다")).toBeTruthy();
});

it("shows slider modes and disables pending or completed actions", () => {
  const props = sectionProps();
  const { rerender } = render(<AttendanceSection {...props} />);
  expect(screen.getByText("밀어서 출석을 완료해주세요")).toBeTruthy();
  rerender(<AttendanceSection {...props} sliderMode="checkout" isPending />);
  expect(screen.getByText("퇴근 준비 중...")).toBeTruthy();
  expect(screen.getByRole("button")).toHaveProperty("disabled", true);
  rerender(<AttendanceSection {...props} sliderMode="completed" isCompleted />);
  expect(screen.getByText("퇴근 완료")).toBeTruthy();
  expect(screen.getByRole("button")).toHaveProperty("disabled", true);
});

it("restarts the success popup timer and renders the selected variant", () => {
  vi.useFakeTimers();
  const { result, unmount } = renderHook(() => useAttendanceSuccessPopup());
  act(() => result.current.show());
  expect(result.current.isVisible).toBe(true);
  expect(result.current.variant).toBe("attendance");
  act(() => vi.advanceTimersByTime(1500));
  act(() => result.current.show("checkout"));
  const { rerender } = render(<AttendanceSuccessOverlay variant={result.current.variant} />);
  expect(screen.getByText("퇴근 완료!")).toBeTruthy();
  rerender(<AttendanceSuccessOverlay variant="attendance" />);
  expect(screen.getByText("출근 완료!")).toBeTruthy();
  act(() => vi.advanceTimersByTime(700));
  expect(result.current.isVisible).toBe(true);
  act(() => vi.advanceTimersByTime(1500));
  expect(result.current.isVisible).toBe(false);
  act(() => result.current.show());
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
