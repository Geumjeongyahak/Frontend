"use client";

import { useMutation } from "@tanstack/react-query";
import { checkOutTeacherAttendance } from "@fsd/entities/learning/daily-schedule";

export function checkOut(dailyScheduleId: number) {
  return checkOutTeacherAttendance({ dailyScheduleId });
}

export function useCheckOutTeacher({
  onSuccess,
  onError,
}: {
  onSuccess: () => void;
  onError: (error: unknown) => void;
}) {
  return useMutation({
    mutationFn: checkOut,
    onSuccess,
    onError,
  });
}
