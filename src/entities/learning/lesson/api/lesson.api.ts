import { authClient } from "@fsd/shared/api";
import type {
  CreateLessonRequestDto,
  LessonDetailResponseDto,
  LessonPathParamsDto,
  LessonRangeQueryParamsDto,
  LessonSummaryResponseDto,
  UpdateLessonRequestDto,
  UpdateLessonStatusRequestDto,
} from "./lesson.dto";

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

export async function createLesson(body: CreateLessonRequestDto) {
  const response = await authClient.post<LessonDetailResponseDto>("/api/v1/lessons", body);
  return response.data;
}

export async function getLessonDetail(pathParams: LessonPathParamsDto) {
  const response = await authClient.get<LessonDetailResponseDto>(
    `/api/v1/lessons/${pathParams.lessonId}`,
  );
  return response.data;
}

export async function updateLesson(pathParams: LessonPathParamsDto, body: UpdateLessonRequestDto) {
  const response = await authClient.patch<LessonDetailResponseDto>(
    `/api/v1/lessons/${pathParams.lessonId}`,
    body,
  );
  return response.data;
}

export async function deleteLesson(pathParams: LessonPathParamsDto) {
  await authClient.delete(`/api/v1/lessons/${pathParams.lessonId}`);
}

export async function updateLessonStatus(
  pathParams: LessonPathParamsDto,
  body: UpdateLessonStatusRequestDto,
) {
  const response = await authClient.patch<LessonDetailResponseDto>(
    `/api/v1/lessons/${pathParams.lessonId}/status`,
    body,
  );
  return response.data;
}
