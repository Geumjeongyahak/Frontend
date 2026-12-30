"use client";

import { useProtectedHomeNavigation } from "@/components/home/useProtectedHomeNavigation";
import { MobileWeeklySchedulePage } from "@fsd/_pages/mobile/weekly-schedule";

export default function MobileWeeklySchedulePageEntry() {
  const { isAuthenticated, isAuthLoading } = useProtectedHomeNavigation();
  return (
    <MobileWeeklySchedulePage isAuthenticated={isAuthenticated} isAuthLoading={isAuthLoading} />
  );
}
