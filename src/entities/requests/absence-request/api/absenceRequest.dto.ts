export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type AbsenceRequestStatus = RequestStatus | "CANCELLED" | "EXPIRED";

export interface RequestStatusQueryParamsDto {
  status?: RequestStatus;
  mine?: boolean;
  keyword?: string;
  page?: number;
  size?: number;
}

export interface CreateAbsenceRequestDto {
  lessonDate: string;
  title: string;
  reason: string;
}

export interface UpdateAbsenceRequestDto {
  title: string;
  reason: string;
}

export interface AbsenceRequestResponseDto {
  id?: number;
  dailyScheduleId?: number;
  lessonDate?: string;
  classroomId?: number;
  classroomName?: string;
  requestedById?: number;
  requestedByName?: string;
  title?: string;
  reason?: string;
  expiresAt?: string;
  status?: AbsenceRequestStatus;
  approvalAt?: string;
  approvalByName?: string;
  note?: string;
  createdAt?: string;
}

export interface AbsenceRequestListResponseDto {
  content: AbsenceRequestResponseDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export type AbsenceRequestListItemDto = AbsenceRequestResponseDto;
