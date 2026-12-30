"use client";

import { WeeklySchedulePage } from "@fsd/_pages/staff/weekly-schedule";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function WeeklySchedulePageClient() {
  const { status } = useAuthSession();
  return <WeeklySchedulePage authStatus={status} />;
}
