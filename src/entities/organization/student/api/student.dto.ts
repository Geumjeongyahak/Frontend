export type StudentStatus = "ENROLLED" | "ON_LEAVE" | "COMPLETED";

export interface StudentListQueryParamsDto {
  name?: string;
  status?: StudentStatus;
  classroomId?: number;
}

export interface StudentClassroomDto {
  id: number;
  name: string;
}

export interface StudentResponseDto {
  id?: number;
  name?: string;
  phoneNumber?: string;
  description?: string;
  classrooms?: StudentClassroomDto[];
  status?: StudentStatus;
}

export type StudentListItemDto = StudentResponseDto;

export type StudentListResponseDto = StudentListItemDto[];
