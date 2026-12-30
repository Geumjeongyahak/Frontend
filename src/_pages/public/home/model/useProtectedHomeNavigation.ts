"use client";

import { useRequireLogin } from "@fsd/features/auth/require-login";
import { useAuthSession } from "@fsd/entities/organization/user";
import { sessionActions } from "./sessionActions";

export function useProtectedHomeNavigation() {
  const { status, user, refreshSession } = useAuthSession(sessionActions);
  const navigation = useRequireLogin({ status, refreshSession });

  return {
    status,
    user,
    ...navigation,
  };
}
