import type { StudentStatus } from "@fsd/entities/organization/student";
export type {
  StudentStatus,
  StudentListQueryParamsDto,
  StudentClassroomDto,
  StudentResponseDto,
  StudentListItemDto,
  StudentListResponseDto,
} from "@fsd/entities/organization/student";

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
