import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";

export type MyPageSession = {
  status: AuthSessionStatus;
  user: UserResponseDto | null;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
};
