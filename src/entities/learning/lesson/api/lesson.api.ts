import { authClient } from "@fsd/shared/api";
import type { LessonSummaryResponseDto, LessonRangeQueryParamsDto } from "./lesson.dto";

export async function getLessons(query: LessonRangeQueryParamsDto) {
  const response = await authClient.get<LessonSummaryResponseDto[]>("/api/v1/lessons", {
    params: query,
  });
  return response.data;
}

// 현재 사용자 기준 수업 목록을 조회하는 요청
export async function getMyLessons(query: LessonRangeQueryParamsDto) {
  const response = await authClient.get<LessonSummaryResponseDto[]>("/api/v1/lessons/me", {
    params: query,
  });
  return response.data;
}
