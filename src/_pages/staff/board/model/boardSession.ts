import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";

export type BoardSession = {
  status: AuthSessionStatus;
  user: UserResponseDto | null;
};
