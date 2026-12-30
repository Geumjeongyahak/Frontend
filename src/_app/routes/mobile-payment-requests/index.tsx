"use client";

import { MobilePaymentRequestsPage } from "@fsd/_pages/mobile/payment-requests";
import { useAuthSession } from "../../session";
import { getAccessToken, getRefreshToken } from "@fsd/shared/api";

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
