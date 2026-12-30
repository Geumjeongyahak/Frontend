"use client";

import { ClassJournalListPage } from "@fsd/_pages/staff/class-journal";
import { useAuthSession } from "../../session";

export default function ClassJournalListPageClient() {
  const { status, user } = useAuthSession();
  return <ClassJournalListPage authStatus={status} user={user} />;
}
