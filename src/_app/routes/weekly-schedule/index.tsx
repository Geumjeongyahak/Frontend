"use client";

import { WeeklySchedulePage } from "@fsd/_pages/staff/weekly-schedule";
import { useAuthSession } from "../../session";

export default function WeeklySchedulePageClient() {
  const { status } = useAuthSession();
  return <WeeklySchedulePage authStatus={status} />;
}
