"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  hasWrittenClassJournal,
  type DailyScheduleDetailResponseDto,
  type CreateDailyScheduleJournalRequestDto,
  type UpdateDailyScheduleJournalRequestDto,
  type UpdateDailyStudentAttendanceItemRequestDto,
} from "@fsd/entities/learning/daily-schedule";
import {
  checkOut,
  markPendingAttendanceSuccessOverlay,
} from "@fsd/features/attendance/check-out-teacher";
import { saveAttendances } from "@fsd/features/attendance/record-student-attendance";
import { saveJournal } from "@fsd/features/learning/write-class-journal";
import { extractApiErrorMessage } from "@fsd/shared/api";

export function useJournalSubmission(
  scheduleDetail: DailyScheduleDetailResponseDto | null | undefined,
) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      createBody,
      updateBody,
      attendances,
    }: {
      createBody: CreateDailyScheduleJournalRequestDto;
      updateBody: UpdateDailyScheduleJournalRequestDto;
      attendances: UpdateDailyStudentAttendanceItemRequestDto[];
    }) => {
      const dailyScheduleId = scheduleDetail?.dailyScheduleId;
      const hasExistingJournal = hasWrittenClassJournal(scheduleDetail);
      const hasCheckedOut =
        scheduleDetail?.teacherAttendance?.isCheckedOut === true ||
        scheduleDetail?.isTeacherCheckedOut === true;

      let schedule =
        hasExistingJournal && typeof dailyScheduleId === "number"
          ? await saveJournal({ dailyScheduleId, body: updateBody })
          : await saveJournal({ body: createBody });

      const pending = saveAttendances(schedule.dailyScheduleId, attendances);
      if (pending) schedule = await pending;

      if (typeof schedule.dailyScheduleId === "number" && !hasExistingJournal && !hasCheckedOut) {
        schedule = await checkOut(schedule.dailyScheduleId);
      }

      return schedule;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["daily-schedules", "list"] });
      await queryClient.invalidateQueries({ queryKey: ["daily-schedules", "detail"] });
      await queryClient.invalidateQueries({ queryKey: ["mobile-home", "daily-schedule"] });
      markPendingAttendanceSuccessOverlay("checkout");
      toast.success("제출이 완료되었습니다.");
      router.push("/");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "제출에 실패했습니다."));
    },
  });
}
