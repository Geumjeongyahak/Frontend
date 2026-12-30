"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createAbsenceRequest,
  absenceRequestQueryKeys,
} from "@fsd/entities/requests/absence-request";

type RequestOptions = {
  onSuccess: (created: Awaited<ReturnType<typeof createAbsenceRequest>>) => void;
  onError: (error: Error) => void;
};

export function useRequestAbsence({ onSuccess, onError }: RequestOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createAbsenceRequest,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: absenceRequestQueryKeys.list() });
      onSuccess(created);
    },
    onError,
  });
}
