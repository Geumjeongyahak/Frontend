"use client";

import { MobileClassJournalWritePage } from "@fsd/_pages/mobile/class-journal";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function MobileClassJournalWritePageClient() {
  const { status, user } = useAuthSession();
  return <MobileClassJournalWritePage authStatus={status} user={user} />;
}
