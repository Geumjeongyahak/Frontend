"use client";

import { getAccessToken, getRefreshToken } from "@/api/client/tokenStorage";
import { useAuthSession } from "@/hooks/useAuthSession";
import { MobileClassJournalListPage } from "@fsd/_pages/mobile/class-journal";

export default function MobileClassJournalListPageAdapter() {
  const { status, refreshSession } = useAuthSession();
  const hasStoredToken = Boolean(getAccessToken() || getRefreshToken());
  return (
    <MobileClassJournalListPage
      status={status}
      hasStoredToken={hasStoredToken}
      refreshSession={refreshSession}
    />
  );
}
