"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  createJournal,
  updateStudentAttendances,
  type UpdateDailyStudentAttendanceItemRequestDto,
} from "@fsd/entities/learning/daily-schedule";
import { extractApiErrorMessage } from "@fsd/shared/api";

export function useJournalSubmission() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      journalBody,
      attendances,
    }: {
      journalBody: Parameters<typeof createJournal>[0];
      attendances: UpdateDailyStudentAttendanceItemRequestDto[];
    }) => {
      const journal = await createJournal(journalBody);
      const dailyScheduleId = journal.dailyScheduleId;

      return typeof dailyScheduleId === "number" && attendances.length > 0
        ? await updateStudentAttendances({ dailyScheduleId }, { attendances })
        : journal;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["daily-schedules", "list"] });
      queryClient.setQueryData(["daily-schedules", "detail", data.dailyScheduleId], data);

      toast.success("수업 일지가 등록되었습니다.");
      if (data.dailyScheduleId) {
        router.push(`/staff/class-management/class-journal/${data.dailyScheduleId}`);
        return;
      }
      router.push("/staff/class-management/class-journal");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "수업 일지 등록에 실패했습니다."));
    },
  });
}
