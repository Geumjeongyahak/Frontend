import { authClient } from "@fsd/shared/api";
import type { ClassroomListResponseDto, ClassroomListQueryParamsDto } from "./classroom.dto";

export async function getClassrooms(query?: ClassroomListQueryParamsDto) {
  const response = await authClient.get<ClassroomListResponseDto>("/api/v1/classrooms", {
    params: query,
  });
  return response.data;
}
