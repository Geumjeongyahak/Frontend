"use client";

import { MobileClassJournalWritePage } from "@fsd/_pages/mobile/class-journal";
import { useAuthSession } from "@fsd/_app/session";

export default function MobileClassJournalWritePageClient() {
  const { status, user } = useAuthSession();
  return <MobileClassJournalWritePage authStatus={status} user={user} />;
}
