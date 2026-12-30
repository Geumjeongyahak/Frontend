"use client";

import { useCallback, useEffect, useState } from "react";
import { AUTH_TOKEN_CHANGE_EVENT, getAccessToken, getRefreshToken } from "@fsd/shared/api";
import type { UserResponseDto } from "../api/user.dto";
import type { AuthSessionStatus } from "./authSessionStatus";
import { useCurrentUserQuery } from "../api/useCurrentUserQuery";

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

export type AuthSessionActions = {
  logout: (body: { refreshToken: string }) => Promise<unknown>;
  clearLocalSession: () => void;
};

export function useAuthSession({ logout: requestLogout, clearLocalSession }: AuthSessionActions) {
  const getCurrentUser = useCurrentUserQuery();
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
  }, [getCurrentUser]);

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
  }, [clearLocalSession, requestLogout]);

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
