"use client";

import { ClassJournalDetailPage } from "@fsd/_pages/staff/class-journal";
import { useAuthSession } from "@fsd/_app/session";

export default function ClassJournalDetailPageClient({
  dailyScheduleId,
}: {
  dailyScheduleId: number;
}) {
  const { status, user } = useAuthSession();
  return (
    <ClassJournalDetailPage dailyScheduleId={dailyScheduleId} authStatus={status} user={user} />
  );
}
