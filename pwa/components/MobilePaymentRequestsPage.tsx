"use client";

import { MobilePaymentRequestsPage } from "@fsd/_pages/mobile/payment-requests";
import { useAuthSession } from "@/hooks/useAuthSession";
import { getAccessToken, getRefreshToken } from "@/api/client/tokenStorage";

function hasStoredToken() {
  return Boolean(getAccessToken() || getRefreshToken());
}

export default function MobilePaymentRequestsPageAdapter() {
  const { status, user, refreshSession } = useAuthSession();
  return (
    <MobilePaymentRequestsPage
      authStatus={status}
      user={user}
      refreshSession={refreshSession}
      hasStoredToken={hasStoredToken}
    />
  );
}
