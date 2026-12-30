"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  approveTeacherApplication,
  rejectTeacherApplication,
  teacherApplicationQueryKeys,
  type TeacherApplicationResponseDto,
} from "@fsd/entities/organization/teacher-application";
import { updateUser, userQueryKeys } from "@fsd/entities/organization/user";

function formatDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

function getApprovalPayload(application?: TeacherApplicationResponseDto) {
  const today = new Date();
  const nextYear = new Date(today);
  nextYear.setFullYear(today.getFullYear() + 1);

  return {
    assignedSubjectIds:
      typeof application?.preferredSubjectId === "number" ? [application.preferredSubjectId] : [],
    teacherStartAt: formatDateInput(today),
    teacherEndAt: formatDateInput(nextYear),
    note: "관리자 승인",
  };
}

export function useTeacherApplicationReview({
  selectedApplicationId,
  rejectNote,
  onApproveSuccess,
  onRejectSuccess,
}: {
  selectedApplicationId: number | null;
  rejectNote: string;
  onApproveSuccess: () => void;
  onRejectSuccess: () => void;
}) {
  const queryClient = useQueryClient();

  const approveMutation = useMutation({
    mutationFn: async (application: TeacherApplicationResponseDto) => {
      if (typeof application.id !== "number" || typeof application.applicantId !== "number") {
        throw new Error("승인에 필요한 신청자 정보가 없습니다.");
      }

      await approveTeacherApplication(
        { applicationId: application.id },
        getApprovalPayload(application),
      );

      await updateUser(
        { userId: application.applicantId },
        {
          role: "VOLUNTEER",
        },
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teacherApplicationQueryKeys.adminList() }),
        queryClient.invalidateQueries({
          queryKey: teacherApplicationQueryKeys.adminDetail(selectedApplicationId ?? 0),
        }),
        queryClient.invalidateQueries({ queryKey: userQueryKeys.admin.users() }),
      ]);
      onApproveSuccess();
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (application: TeacherApplicationResponseDto) => {
      if (typeof application.id !== "number") {
        throw new Error("반려에 필요한 신청 정보가 없습니다.");
      }

      await rejectTeacherApplication(
        { applicationId: application.id },
        { note: rejectNote.trim() || "관리자 반려" },
      );
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: teacherApplicationQueryKeys.adminList() }),
        queryClient.invalidateQueries({
          queryKey: teacherApplicationQueryKeys.adminDetail(selectedApplicationId ?? 0),
        }),
      ]);
      onRejectSuccess();
    },
  });

  return { approveMutation, rejectMutation };
}
