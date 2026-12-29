"use client";

import { useCallback, useEffect, useState } from "react";
import { clearLocalSession, logout as requestLogout } from "@fsd/features/auth/sign-out";
import {
  AUTH_TOKEN_CHANGE_EVENT,
  getAccessToken,
  getRefreshToken,
} from "@/api/client/tokenStorage";
import { getCurrentUser } from "@/api/user/user.api";
import type { UserResponseDto } from "@/api/user/user.dto";
import type { AuthSessionStatus } from "@fsd/entities/organization/user";
export type { AuthSessionStatus } from "@fsd/entities/organization/user";

type AuthSessionState = {
  status: AuthSessionStatus;
  user: UserResponseDto | null;
};

const initialState: AuthSessionState = {
  status: "loading",
  user: null,
};

function hasStoredToken() {
  return Boolean(getAccessToken() || getRefreshToken());
}

export function useAuthSession() {
  const [state, setState] = useState<AuthSessionState>(initialState);

  const refreshSession = useCallback(async () => {
    if (!hasStoredToken()) {
      setState({ status: "unauthenticated", user: null });
      return;
    }

    setState((current) => ({
      status: current.status === "authenticated" ? "authenticated" : "loading",
      user: current.user,
    }));

    try {
      const user = await getCurrentUser();
      setState({ status: "authenticated", user });
    } catch {
      setState({ status: hasStoredToken() ? "error" : "unauthenticated", user: null });
    }
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = getRefreshToken();

    if (!refreshToken) {
      clearLocalSession();
      setState({ status: "unauthenticated", user: null });
      return;
    }

    try {
      await requestLogout({ refreshToken });
    } catch {
      clearLocalSession();
    } finally {
      setState({ status: "unauthenticated", user: null });
    }
  }, []);

  useEffect(() => {
    refreshSession();

    function handleTokenChange() {
      refreshSession();
    }

    window.addEventListener(AUTH_TOKEN_CHANGE_EVENT, handleTokenChange);
    window.addEventListener("storage", handleTokenChange);

    return () => {
      window.removeEventListener(AUTH_TOKEN_CHANGE_EVENT, handleTokenChange);
      window.removeEventListener("storage", handleTokenChange);
    };
  }, [refreshSession]);

  return {
    ...state,
    refreshSession,
    signOut,
  };
}
