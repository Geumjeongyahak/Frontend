"use client";

import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getAllEvents,
  filterEventsInDateRange,
  eventQueryKeys,
} from "@fsd/entities/learning/event";
import { getMyLessons, lessonQueryKeys } from "@fsd/entities/learning/lesson";
import { useNotificationInbox } from "@fsd/entities/notification";
import type { UserResponseDto } from "@fsd/entities/organization/user";
import { consumePendingAttendanceSuccessOverlay } from "@fsd/features/attendance/check-out-teacher";
import type { MobileHomeDayValue, MobileScheduleMode } from "./types";
import { getCurrentDayValue, toAllScheduleItems, toMyLessonCardItems } from "./schedule";
import {
  useAttendanceSuccessPopup,
  useTeacherAttendancePanel,
} from "@fsd/widgets/learning/teacher-attendance-panel";

dayjs.extend(isoWeek);

export type MobileHomeNavigation = {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  navigateWhenAuthenticated: (href: string) => void;
  user: UserResponseDto | null;
};

export function useMobileHomeScreen({
  isAuthenticated,
  isAuthLoading,
  navigateWhenAuthenticated,
  user,
}: MobileHomeNavigation) {
  const popup = useAttendanceSuccessPopup();
  const showPopup = popup.show;
  const { unreadCount } = useNotificationInbox();
  const [selectedDay, setSelectedDay] = useState<MobileHomeDayValue>(getCurrentDayValue);
  const [scheduleMode, setScheduleMode] = useState<MobileScheduleMode>("all");

  const weekFrom = dayjs().startOf("isoWeek").format("YYYY-MM-DD");
  const weekTo = dayjs().endOf("isoWeek").format("YYYY-MM-DD");

  const myLessonsQuery = useQuery({
    queryKey: lessonQueryKeys.myWeekly(weekFrom, weekTo),
    queryFn: () => getMyLessons({ from: weekFrom, to: weekTo }),
    enabled: isAuthenticated,
    retry: false,
  });

  const weeklyEventsQuery = useQuery({
    queryKey: eventQueryKeys.weekly(weekFrom, weekTo),
    queryFn: () => getAllEvents({ page: 0, size: 100 }),
    retry: false,
  });
  const weeklyEvents = useMemo(
    () => filterEventsInDateRange(weeklyEventsQuery.data?.content ?? [], weekFrom, weekTo),
    [weekFrom, weekTo, weeklyEventsQuery.data?.content],
  );

  const attendance = useTeacherAttendancePanel({
    isAuthenticated,
    isAuthLoading,
    onSuccess: showPopup,
  });

  const myLessonCards = useMemo(() => {
    if (!isAuthenticated) {
      return [];
    }

    return toMyLessonCardItems(myLessonsQuery.data ?? []).filter(
      (item) => item.dayValue === selectedDay,
    );
  }, [isAuthenticated, myLessonsQuery.data, selectedDay]);

  const allScheduleItems = useMemo(() => {
    return toAllScheduleItems(
      isAuthenticated ? (myLessonsQuery.data ?? []) : [],
      weeklyEvents,
    ).filter((item) => item.dayValue === selectedDay);
  }, [isAuthenticated, myLessonsQuery.data, selectedDay, weeklyEvents]);

  useEffect(() => {
    const pendingOverlayVariant = consumePendingAttendanceSuccessOverlay();

    if (pendingOverlayVariant) {
      showPopup(pendingOverlayVariant);
    }
  }, [showPopup]);

  function openCheckoutJournal() {
    navigateWhenAuthenticated("/journal/write");
  }

  return {
    userName: user?.name ?? "선생님",
    isAuthLoading,
    isAttendanceSectionLoading: attendance.isAttendanceSectionLoading,
    isAuthenticated,
    navigateWhenAuthenticated,
    selectedDay,
    setSelectedDay,
    scheduleMode,
    setScheduleMode,
    unreadCount,
    popupVisible: popup.isVisible,
    popupVariant: popup.variant,
    todayLesson: attendance.todayLesson,
    myLessonCards,
    allScheduleItems,
    sliderMode: attendance.sliderMode,
    isAttendanceReady: attendance.isAttendanceReady,
    isCheckoutReady: attendance.isCheckoutReady,
    isAttendancePending: attendance.isAttendancePending,
    isCheckoutPending: attendance.isCheckoutPending,
    hasCompletedAttendance: attendance.hasCompletedAttendance,
    hasCheckedOut: attendance.hasCheckedOut,
    hasWrittenJournal: attendance.hasWrittenJournal,
    attendanceGuide: attendance.attendanceGuide,
    scheduleEmptyMessage:
      !isAuthenticated && scheduleMode === "mine"
        ? "로그인이 필요합니다."
        : scheduleMode === "mine"
          ? "해당 요일에 일정이 없습니다."
          : "일정이 없습니다.",
    attendanceTitle: attendance.todayLesson?.classroomName
      ? `${attendance.todayLesson.classroomName}\u00A0수업`
      : "오늘 수업이 없습니다",
    loadingSchedule:
      weeklyEventsQuery.isLoading ||
      (isAuthenticated && (myLessonsQuery.isLoading || attendance.isTodayLessonsLoading)),
    completeAttendance: attendance.completeAttendance,
    completeCheckout: attendance.completeCheckout,
    openCheckoutJournal,
  };
}
