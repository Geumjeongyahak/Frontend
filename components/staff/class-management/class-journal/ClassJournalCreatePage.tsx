"use client";

import { ClassJournalCreatePage } from "@fsd/_pages/staff/class-journal";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function ClassJournalCreatePageClient() {
  const { status, user } = useAuthSession();
  return <ClassJournalCreatePage authStatus={status} user={user} />;
}
