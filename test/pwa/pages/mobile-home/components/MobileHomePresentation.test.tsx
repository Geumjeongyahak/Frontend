import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomeHeader from "@/pwa/pages/mobile-home/components/HomeHeader";
import WeeklyScheduleSection from "@/pwa/pages/mobile-home/components/WeeklyScheduleSection";
import ClassJournalShortcutSection from "@/pwa/pages/mobile-home/components/ClassJournalShortcutSection";
import RequestShortcutSection from "@/pwa/pages/mobile-home/components/RequestShortcutSection";
import TimetableShortcutSection from "@/pwa/pages/mobile-home/components/TimetableShortcutSection";

describe("mobile home presentation", () => {
  it("shows schedule details, expands the list and resets the dialog for a different day", () => {
    const onDaySelect = vi.fn();
    const onModeChange = vi.fn();
    const props = {
      isAuthLoading: false,
      selectedDay: 1 as const,
      mode: "all" as const,
      myLessons: [],
      allSchedules: [1, 2, 3, 4].map((n) => ({
        id: String(n),
        dayValue: 1 as const,
        title: `일정 ${n}`,
        timeLabel: "09:00",
        kind: "event" as const,
        isCancelled: false,
        date: "2026-12-28",
        description: "회의 내용",
      })),
      loading: false,
      emptyMessage: "일정 없음",
      onDaySelect,
      onModeChange,
    };
    const { rerender } = render(<WeeklyScheduleSection {...props} />);
    expect(screen.queryByText("일정 4")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "펼치기" }));
    fireEvent.click(screen.getByRole("button", { name: /일정 4/ }));
    expect(screen.getByRole("dialog", { name: "일정 4" }).textContent).toContain("회의 내용");
    rerender(<WeeklyScheduleSection {...props} selectedDay={2} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "일정 보기 전환" }));
    expect(onModeChange).toHaveBeenCalledWith("mine");
    fireEvent.click(screen.getByRole("button", { name: "월" }));
    expect(onDaySelect).toHaveBeenCalledWith(1);
  });

  it("renders the header and delegates shortcut actions", () => {
    const action = vi.fn();
    render(
      <>
        <HomeHeader
          isAuthLoading={false}
          isAuthenticated
          userName="교원"
          unreadCount={12}
          onProfileClick={action}
          onNotificationClick={action}
          onLoginClick={action}
        />
        <ClassJournalShortcutSection onWriteClick={action} onListClick={action} />
        <RequestShortcutSection onPaymentClick={action} onClassRequestClick={action} />
        <TimetableShortcutSection onScheduleClick={action} />
      </>,
    );
    expect(screen.getByText("교원 선생님")).toBeTruthy();
    expect(screen.getByText("9")).toBeTruthy();
    for (const name of [
      "알림함 열기",
      /새 수업 일지 작성/,
      /수업 일지 목록/,
      /결제 신청/,
      /교환 · 결강 신청/,
      /주간 시간표/,
    ]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(action).toHaveBeenCalledTimes(6);
  });
});
