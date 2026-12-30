"use client";

import { useMutation } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { getJournalSheetLink } from "@fsd/entities/learning/daily-schedule";
import { extractApiErrorMessage } from "@fsd/shared/api";

export function useJournalSheetLink() {
  return useMutation({
    mutationFn: getJournalSheetLink,
    onSuccess: ({ url }) => {
      if (!url) {
        toast.error("수업 일지 출력 링크를 불러오지 못했습니다.");
        return;
      }

      window.open(url, "_blank", "noopener,noreferrer");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "수업 일지 출력 링크 조회에 실패했습니다."));
    },
  });
}
