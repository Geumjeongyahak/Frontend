"use client";

import { getAccessToken, getRefreshToken } from "@fsd/shared/api";
import { useAuthSession } from "../../session";
import { MobileClassJournalListPage } from "@fsd/_pages/mobile/class-journal";

function hasStoredToken() {
  return Boolean(getAccessToken() || getRefreshToken());
}

export default function MobileClassJournalListPageAdapter() {
  const { status, refreshSession } = useAuthSession();
  return (
    <MobileClassJournalListPage
      status={status}
      hasStoredToken={hasStoredToken}
      refreshSession={refreshSession}
    />
  );
}
