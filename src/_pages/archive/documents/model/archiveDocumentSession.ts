import type { AuthSessionStatus, UserResponseDto } from "@fsd/entities/organization/user";

export type ArchiveDocumentSession = {
  status: AuthSessionStatus;
  user: UserResponseDto | null;
};
