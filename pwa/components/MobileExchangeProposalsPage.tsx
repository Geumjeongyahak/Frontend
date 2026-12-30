"use client";

import { MobileExchangeProposalsPage } from "@fsd/_pages/mobile/exchange-proposals";
import { useAuthSession } from "@/hooks/useAuthSession";
import { getAccessToken, getRefreshToken } from "@/api/client/tokenStorage";

function hasStoredToken() {
  return Boolean(getAccessToken() || getRefreshToken());
}

export default function MobileExchangeProposalsPageAdapter({ requestId }: { requestId: number }) {
  const { status, user, refreshSession } = useAuthSession();
  return (
    <MobileExchangeProposalsPage
      requestId={requestId}
      authStatus={status}
      user={user}
      refreshSession={refreshSession}
      hasStoredToken={hasStoredToken}
    />
  );
}
