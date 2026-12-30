"use client";

import { useRequireLogin } from "@fsd/features/auth/require-login";
import { useAuthSession } from "@/hooks/useAuthSession";

export function useProtectedHomeNavigation() {
  const { status, user, refreshSession } = useAuthSession();
  const navigation = useRequireLogin({ status, refreshSession });

  return {
    status,
    user,
    ...navigation,
  };
}
