import { authClient } from "@fsd/shared/api";
import type {
  RequestStatusQueryParamsDto,
  CreateAbsenceRequestDto,
  UpdateAbsenceRequestDto,
  AbsenceRequestResponseDto,
  AbsenceRequestListResponseDto,
} from "./absenceRequest.dto";

// 결강 요청 목록을 조회하는 요청
export async function getAbsenceRequests(query?: RequestStatusQueryParamsDto) {
  const response = await authClient.get<AbsenceRequestListResponseDto>("/api/v1/absence-requests", {
    params: query,
  });
  return response.data;
}

// 결강 요청을 생성하는 요청
export async function createAbsenceRequest(body: CreateAbsenceRequestDto) {
  const response = await authClient.post<AbsenceRequestResponseDto>(
    "/api/v1/absence-requests",
    body,
  );
  return response.data;
}

// 특정 결강 요청 상세를 조회하는 요청
export async function getAbsenceRequestDetail(pathParams: { requestId: number }) {
  const response = await authClient.get<AbsenceRequestResponseDto>(
    `/api/v1/absence-requests/${pathParams.requestId}`,
  );
  return response.data;
}

// 특정 결강 요청을 수정하는 요청
export async function updateAbsenceRequest(
  pathParams: { requestId: number },
  body: UpdateAbsenceRequestDto,
) {
  const response = await authClient.patch<AbsenceRequestResponseDto>(
    `/api/v1/absence-requests/${pathParams.requestId}`,
    body,
  );
  return response.data;
}

// 특정 결강 요청을 승인하는 요청
export async function approveAbsenceRequest(pathParams: { requestId: number }) {
  const response = await authClient.patch<AbsenceRequestResponseDto>(
    `/api/v1/absence-requests/${pathParams.requestId}/approve`,
  );
  return response.data;
}

// 특정 결강 요청을 반려하는 요청
export async function rejectAbsenceRequest(
  pathParams: { requestId: number },
  body: { note: string },
) {
  const response = await authClient.patch<AbsenceRequestResponseDto>(
    `/api/v1/absence-requests/${pathParams.requestId}/reject`,
    body,
  );
  return response.data;
}

// 특정 결강 요청을 삭제하는 요청
export async function deleteAbsenceRequest(pathParams: { requestId: number }) {
  await authClient.delete(`/api/v1/absence-requests/${pathParams.requestId}`);
}
