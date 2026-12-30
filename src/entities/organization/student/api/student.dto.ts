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

export interface StudentPathParamsDto {
  studentId: number;
}

export interface StudentClassroomPathParamsDto extends StudentPathParamsDto {
  classroomId: number;
}

export interface CreateStudentRequestDto {
  name: string;
  phoneNumber?: string;
  description?: string;
  classroomIds: number[];
}

export interface UpdateStudentRequestDto {
  name?: string;
  phoneNumber?: string;
  description?: string;
  status?: StudentStatus;
  classroomIds?: number[];
}
