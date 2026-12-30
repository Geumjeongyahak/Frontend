import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";

export type TeacherApplicationSession = {
  status: AuthSessionStatus;
  user: UserResponseDto | null;
};
