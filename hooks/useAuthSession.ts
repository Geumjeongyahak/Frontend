"use client";

import { configureAuth } from "@fsd/_app/bootstrap";
import { useAuthSession as useUserAuthSession } from "@fsd/entities/organization/user";
import { clearLocalSession, logout } from "@fsd/features/auth/sign-out";

export type { AuthSessionStatus } from "@fsd/entities/organization/user";

configureAuth();

const actions = { clearLocalSession, logout };

export function useAuthSession() {
  return useUserAuthSession(actions);
}
