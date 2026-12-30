"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createLessonExchangeRequest,
  lessonExchangeQueryKeys,
} from "@fsd/entities/requests/lesson-exchange";

type RequestOptions = {
  onSuccess: (created: Awaited<ReturnType<typeof createLessonExchangeRequest>>) => void;
  onError: (error: Error) => void;
};

export function useRequestLessonExchange({ onSuccess, onError }: RequestOptions) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createLessonExchangeRequest,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: lessonExchangeQueryKeys.list() });
      onSuccess(created);
    },
    onError,
  });
}
