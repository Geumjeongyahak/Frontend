"use client";

import { useMutation } from "@tanstack/react-query";
import { checkOutTeacherAttendance } from "@fsd/entities/learning/daily-schedule";

export function useCheckOutTeacher({
  onSuccess,
  onError,
}: {
  onSuccess: () => void;
  onError: (error: unknown) => void;
}) {
  return useMutation({
    mutationFn: (dailyScheduleId: number) => checkOutTeacherAttendance({ dailyScheduleId }),
    onSuccess,
    onError,
  });
}
