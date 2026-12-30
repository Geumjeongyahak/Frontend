"use client";

import { MobileClassRequestsPage } from "@fsd/_pages/mobile/class-requests";
import { useAuthSession } from "@/hooks/useAuthSession";
import { getAccessToken, getRefreshToken } from "@/api/client/tokenStorage";

function hasStoredToken() {
  return Boolean(getAccessToken() || getRefreshToken());
}

export default function MobileClassRequestsPageAdapter() {
  const { status, user, refreshSession } = useAuthSession();
  return (
    <MobileClassRequestsPage
      authStatus={status}
      user={user}
      refreshSession={refreshSession}
      hasStoredToken={hasStoredToken}
    />
  );
}
