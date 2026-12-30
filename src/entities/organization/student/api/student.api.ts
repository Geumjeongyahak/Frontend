import { authClient } from "@fsd/shared/api";
import type { StudentListQueryParamsDto, StudentListResponseDto } from "./student.dto";

// 학생 목록을 조회하는 요청
export async function getStudents(queryParams?: StudentListQueryParamsDto) {
  const response = await authClient.get<StudentListResponseDto>("/api/v1/students", {
    params: queryParams,
  });
  return response.data;
}
