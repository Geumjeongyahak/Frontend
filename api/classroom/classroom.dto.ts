import type { ClassroomType } from "@fsd/entities/organization/classroom";

export type {
  ClassroomType,
  ClassroomListQueryParamsDto,
  ClassroomDetailResponseDto,
  ClassroomListItemDto,
  ClassroomListResponseDto,
} from "@fsd/entities/organization/classroom";

export interface CreateClassroomRequestDto {
  name: string;
  type: ClassroomType;
  description?: string;
}

export interface UpdateClassroomRequestDto {
  name?: string;
  type?: ClassroomType;
  description?: string;
}

export interface ClassroomPathParamsDto {
  id: number;
}
