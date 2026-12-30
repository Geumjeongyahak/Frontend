"use client";

import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { getAccessToken, getRefreshToken } from "@fsd/shared/api";
import type { AuthSessionStatus } from "@fsd/entities/organization/user";

const LOGIN_REQUIRED_TOAST_ID = "home-login-required";
const LOGIN_REDIRECT_DELAY_MS = 900;

type RequireLoginOptions = {
  status: AuthSessionStatus;
  refreshSession: () => Promise<void>;
};

export function useRequireLogin({ status, refreshSession }: RequireLoginOptions) {
  const router = useRouter();
  const isAuthenticated = status === "authenticated";
  const hasStoredToken = Boolean(getAccessToken() || getRefreshToken());

  function navigateWhenAuthenticated(href: string) {
    if (status === "loading" && hasStoredToken) {
      return;
    }

    if (status === "error" && hasStoredToken) {
      refreshSession().catch(() => undefined);
      return;
    }

    if (!isAuthenticated) {
      toast.info("로그인이 필요합니다.", {
        toastId: LOGIN_REQUIRED_TOAST_ID,
      });

      window.setTimeout(() => {
        router.push("/login");
      }, LOGIN_REDIRECT_DELAY_MS);
      return;
    }

    router.push(href);
  }

  return {
    isAuthLoading: status === "loading",
    isAuthenticated,
    navigateWhenAuthenticated,
  };
}
