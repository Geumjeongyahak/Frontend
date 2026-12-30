"use client";

import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  getDailyScheduleDetailIfExists,
  updateTeacherAttendance,
  type DailyScheduleDetailResponseDto,
} from "@fsd/entities/learning/daily-schedule";
import { getMyLessons, lessonQueryKeys } from "@fsd/entities/learning/lesson";
import { useCheckOutTeacher } from "@fsd/features/attendance/check-out-teacher";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { isWithinAttendanceRange } from "../lib/attendanceLocation";

function hasWrittenClassJournal(schedule?: DailyScheduleDetailResponseDto | null) {
  return Boolean(schedule?.lessons?.some((lesson) => Boolean(lesson.note?.trim())));
}

const ATTENDANCE_TARGET_LATITUDE = Number(process.env.NEXT_PUBLIC_ATTENDANCE_TARGET_LATITUDE);
const ATTENDANCE_TARGET_LONGITUDE = Number(process.env.NEXT_PUBLIC_ATTENDANCE_TARGET_LONGITUDE);
const ATTENDANCE_TARGET_RADIUS_METERS = Number(
  process.env.NEXT_PUBLIC_ATTENDANCE_TARGET_RADIUS_METERS ?? "100",
);
const ATTENDANCE_TARGET_LABEL =
  process.env.NEXT_PUBLIC_ATTENDANCE_TARGET_LABEL?.trim() || "설정된 출석 위치";

function isAttendanceLocationConfigured() {
  return (
    Number.isFinite(ATTENDANCE_TARGET_LATITUDE) && Number.isFinite(ATTENDANCE_TARGET_LONGITUDE)
  );
}

function getTodayIsoDate() {
  return dayjs().format("YYYY-MM-DD");
}

function hasLessonStartedToday(startTime?: string) {
  if (!startTime) {
    return false;
  }

  const attendanceAvailableAt = dayjs(`${getTodayIsoDate()}T${startTime}`).subtract(30, "minute");

  if (!attendanceAvailableAt.isValid()) {
    return false;
  }

  return !attendanceAvailableAt.isAfter(dayjs());
}

export function useTeacherAttendancePanel({
  isAuthenticated,
  isAuthLoading,
  onSuccess,
}: {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  onSuccess: (variant: "attendance" | "checkout") => void;
}) {
  const [isAttendanceResolving, setIsAttendanceResolving] = useState(false);
  const [isCheckoutResolving, setIsCheckoutResolving] = useState(false);
  const today = getTodayIsoDate();

  const todayLessonsQuery = useQuery({
    queryKey: lessonQueryKeys.myWeekly(today, today),
    queryFn: () => getMyLessons({ from: today, to: today }),
    enabled: isAuthenticated,
    retry: false,
  });

  const todayLesson = useMemo(() => {
    if (!isAuthenticated) {
      return undefined;
    }

    return [...(todayLessonsQuery.data ?? [])]
      .filter(
        (lesson) =>
          !lesson.isAbsent && lesson.status !== "CANCELED" && lesson.status !== "CANCELLED",
      )
      .sort((left, right) =>
        (left.startTime ?? "99:99").localeCompare(right.startTime ?? "99:99"),
      )[0];
  }, [isAuthenticated, todayLessonsQuery.data]);

  const attendanceQuery = useQuery({
    queryKey: ["mobile-home", "daily-schedule", todayLesson?.classroomId, today] as const,
    queryFn: () =>
      getDailyScheduleDetailIfExists({
        classroomId: todayLesson?.classroomId as number,
        lessonDate: today,
      }),
    enabled: isAuthenticated && typeof todayLesson?.classroomId === "number",
    retry: false,
  });

  const isAttendanceSectionLoading =
    isAuthLoading ||
    (isAuthenticated &&
      (todayLessonsQuery.isLoading ||
        (typeof todayLesson?.classroomId === "number" &&
          attendanceQuery.isLoading &&
          !attendanceQuery.data)));

  const hasCompletedAttendance =
    attendanceQuery.data?.teacherAttendance?.status === "PRESENT" ||
    attendanceQuery.data?.teacherAttendanceStatus === "PRESENT";
  const hasCheckedOut =
    attendanceQuery.data?.teacherAttendance?.isCheckedOut === true ||
    attendanceQuery.data?.isTeacherCheckedOut === true;
  const hasWrittenJournal = hasWrittenClassJournal(attendanceQuery.data);
  const hasLessonStarted = hasLessonStartedToday(todayLesson?.startTime);

  const attendanceMutation = useMutation({
    mutationFn: ({ latitude, longitude }: { latitude: number; longitude: number }) =>
      updateTeacherAttendance(
        { dailyScheduleId: attendanceQuery.data?.dailyScheduleId as number },
        {
          status: "PRESENT",
          latitude,
          longitude,
        },
      ),
    onSuccess: () => {
      setIsAttendanceResolving(false);
      onSuccess("attendance");
      toast.success("출근이 완료되었습니다.");
      attendanceQuery.refetch().catch(() => undefined);
    },
    onError: (error) => {
      setIsAttendanceResolving(false);
      toast.error(
        extractApiErrorMessage(error, "출석 처리에 실패했습니다. 잠시 후 다시 시도해주세요."),
      );
    },
  });
  const isAttendanceReady =
    isAuthenticated &&
    isAttendanceLocationConfigured() &&
    typeof attendanceQuery.data?.dailyScheduleId === "number" &&
    hasLessonStarted &&
    !hasCompletedAttendance;
  const isCheckoutReady =
    isAuthenticated &&
    typeof attendanceQuery.data?.dailyScheduleId === "number" &&
    hasLessonStarted &&
    hasCompletedAttendance &&
    !hasCheckedOut;

  const checkoutMutation = useCheckOutTeacher({
    onSuccess: () => {
      setIsCheckoutResolving(false);
      onSuccess("checkout");
      toast.success("퇴근이 완료되었습니다.");
      attendanceQuery.refetch().catch(() => undefined);
    },
    onError: (error) => {
      setIsCheckoutResolving(false);
      toast.error(
        extractApiErrorMessage(error, "퇴근 처리에 실패했습니다. 잠시 후 다시 시도해주세요."),
      );
    },
  });

  const sliderMode: "attendance" | "checkout" | "completed" = hasCheckedOut
    ? "completed"
    : isCheckoutReady
      ? "checkout"
      : "attendance";

  const attendanceGuide = !isAuthenticated
    ? "로그인 후 이용해 주세요"
    : !todayLesson
      ? "오늘 진행 예정인 수업이 없습니다."
      : !isAttendanceLocationConfigured()
        ? "환경 변수에 출석 위치가 설정되지 않았습니다."
        : typeof attendanceQuery.data?.dailyScheduleId !== "number"
          ? "오늘 수업 일정이 아직 생성되지 않았습니다."
          : !hasLessonStarted
            ? "수업 시작 30분 전부터 출석할 수 있습니다."
            : hasCheckedOut
              ? "오늘 수업의 출석과 퇴근을 모두 완료했습니다."
              : hasCompletedAttendance
                ? hasWrittenJournal
                  ? "수업 일지가 확인되었습니다. 밀어서 바로 퇴근할 수 있습니다."
                  : "퇴근을 완료하려면 수업 일지를 작성해야 합니다."
                : `${ATTENDANCE_TARGET_LABEL} 반경 ${ATTENDANCE_TARGET_RADIUS_METERS}m 안에서 출석할 수 있습니다.`;

  function completeAttendance({ reset }: { reset: () => void }) {
    if (!isAttendanceReady || attendanceMutation.isPending || isAttendanceResolving) {
      reset();
      return;
    }

    if (!navigator.geolocation) {
      reset();
      toast.error("현재 브라우저에서는 위치 확인을 지원하지 않습니다.");
      return;
    }

    setIsAttendanceResolving(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const isAllowed = isWithinAttendanceRange(
          latitude,
          longitude,
          ATTENDANCE_TARGET_LATITUDE,
          ATTENDANCE_TARGET_LONGITUDE,
          ATTENDANCE_TARGET_RADIUS_METERS,
        );

        if (!isAllowed) {
          setIsAttendanceResolving(false);
          reset();
          toast.error(
            `${ATTENDANCE_TARGET_LABEL} 반경 ${ATTENDANCE_TARGET_RADIUS_METERS}m 안에서만 출석할 수 있습니다.`,
          );
          return;
        }

        attendanceMutation.mutate({ latitude, longitude });
      },
      () => {
        setIsAttendanceResolving(false);
        reset();
        toast.error("위치 권한이 필요합니다. 브라우저에서 위치 권한을 허용해주세요.");
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      },
    );
  }

  async function completeCheckout({
    reset,
    onRequireJournal,
  }: {
    reset: () => void;
    onRequireJournal: () => void;
  }) {
    if (!isCheckoutReady || checkoutMutation.isPending || isCheckoutResolving) {
      reset();
      return;
    }

    setIsCheckoutResolving(true);

    try {
      const latestSchedule = (await attendanceQuery.refetch()).data;
      const dailyScheduleId = latestSchedule?.dailyScheduleId;

      if (typeof dailyScheduleId !== "number") {
        setIsCheckoutResolving(false);
        reset();
        toast.error("오늘 수업 일정을 다시 확인해 주세요.");
        return;
      }

      if (latestSchedule?.teacherAttendance?.isCheckedOut || latestSchedule?.isTeacherCheckedOut) {
        setIsCheckoutResolving(false);
        onSuccess("checkout");
        reset();
        return;
      }

      if (!hasWrittenClassJournal(latestSchedule)) {
        setIsCheckoutResolving(false);
        reset();
        onRequireJournal();
        return;
      }

      checkoutMutation.mutate(dailyScheduleId);
    } catch {
      setIsCheckoutResolving(false);
      reset();
      toast.error("수업 일지 확인에 실패했습니다. 잠시 후 다시 시도해주세요.");
    }
  }

  return {
    isAttendanceSectionLoading,
    isTodayLessonsLoading: todayLessonsQuery.isLoading,
    todayLesson,
    sliderMode,
    isAttendanceReady,
    isCheckoutReady,
    isAttendancePending: isAttendanceResolving || attendanceMutation.isPending,
    isCheckoutPending: isCheckoutResolving || checkoutMutation.isPending,
    hasCompletedAttendance,
    hasCheckedOut,
    hasWrittenJournal,
    attendanceGuide,
    completeAttendance,
    completeCheckout,
  };
}
