"use client";

import { ClassJournalListPage } from "@fsd/_pages/staff/class-journal";
import { useAuthSession } from "@fsd/_app/session";

export default function ClassJournalListPageClient() {
  const { status, user } = useAuthSession();
  return <ClassJournalListPage authStatus={status} user={user} />;
}
