import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import dayjs, { type Dayjs } from "dayjs";
import { toast } from "react-toastify";
import {
  copySubjects,
  subjectQueryKeys,
  type CopySubjectFailureDto,
} from "@fsd/entities/learning/subject";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { extractCopyFailures } from "../lib/copyFailure";

export function getNextMonthRange(monthFrom: string) {
  const next = dayjs(monthFrom).add(1, "month").startOf("month");
  return { from: next.format("YYYY-MM-DD"), to: next.endOf("month").format("YYYY-MM-DD") };
}

const COPY_SUBJECT_LIMIT = 200;

export function useCopyTimetable(
  monthStart: Dayjs,
  copySourceIds: number[],
  setMonthStart: (date: Dayjs) => void,
  setSettingsModal: (mode: "copy" | null) => void,
) {
  const queryClient = useQueryClient();
  // 열 때의 원본 달·과목을 고정해 둔다 (모달이 열린 채 배경에서 달을 바꿔도 대상이 바뀌지 않게)
  const [copyTarget, setCopyTarget] = useState<{
    sourceLabel: string;
    sourceIds: number[];
    from: string;
    to: string;
  } | null>(null);
  const [copyFailures, setCopyFailures] = useState<CopySubjectFailureDto[]>([]);
  const [copyError, setCopyError] = useState<string | null>(null);

  const openCopyModal = () => {
    setSettingsModal("copy");
    setCopyFailures([]);
    setCopyError(null);
    setCopyTarget({
      sourceLabel: monthStart.format("YYYY년 M월"),
      sourceIds: copySourceIds,
      ...getNextMonthRange(monthStart.startOf("month").format("YYYY-MM-DD")),
    });
  };
  const closeCopyModal = () => {
    setSettingsModal(null);
    setCopyTarget(null);
    setCopyFailures([]);
    setCopyError(null);
  };
  const copyMutation = useMutation({
    mutationFn: (target: { sourceIds: number[]; from: string; to: string }) => {
      if (!target.from || !target.to) throw new Error("새 기간을 입력해 주세요.");
      if (target.from > target.to) throw new Error("시작일은 종료일보다 늦을 수 없습니다.");
      if (target.sourceIds.length > COPY_SUBJECT_LIMIT) {
        throw new Error(
          `한 번에 ${COPY_SUBJECT_LIMIT}개까지 복사할 수 있습니다. 지금은 ${target.sourceIds.length}개입니다.`,
        );
      }
      return copySubjects({
        subjectIds: target.sourceIds,
        startAt: target.from,
        endAt: target.to,
      });
    },
    onSuccess: async (result, target) => {
      toast.success(`과목 ${result.copiedCount}개를 복사했습니다.`);
      await queryClient.invalidateQueries({ queryKey: subjectQueryKeys.admin.subjects() });
      setMonthStart(dayjs(target.from).startOf("month"));
      closeCopyModal();
    },
    onError: (error) => {
      const failures = extractCopyFailures(error);
      setCopyFailures(failures);
      setCopyError(extractApiErrorMessage(error, "시간표를 복사하지 못했습니다."));
    },
  });

  function submitCopy() {
    if (!copyTarget) return;
    setCopyError(null);
    setCopyFailures([]);
    copyMutation.mutate(copyTarget);
  }
  return {
    copyTarget,
    setCopyTarget,
    copyError,
    copyFailures,
    openCopyModal,
    closeCopyModal,
    submitCopy,
    isCopyPending: copyMutation.isPending,
  };
}
