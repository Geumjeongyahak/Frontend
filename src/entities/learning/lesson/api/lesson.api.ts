import { authClient } from "@fsd/shared/api";
import type { LessonSummaryResponseDto, LessonRangeQueryParamsDto } from "./lesson.dto";

export async function getLessons(query: LessonRangeQueryParamsDto) {
  const response = await authClient.get<LessonSummaryResponseDto[]>("/api/v1/lessons", {
    params: query,
  });
  return response.data;
}
