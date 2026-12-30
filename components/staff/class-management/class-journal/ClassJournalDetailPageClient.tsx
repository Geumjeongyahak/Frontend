"use client";

import { ClassJournalDetailPage } from "@fsd/_pages/staff/class-journal";
import { useAuthSession } from "@/hooks/useAuthSession";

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
