"use client";

import { WeeklySchedulePanel } from "@fsd/widgets/learning/schedule-summary";
import { useProtectedHomeNavigation } from "@/components/home/useProtectedHomeNavigation";

export default function HomeWeeklySchedulePanel() {
  const { navigateWhenAuthenticated, user } = useProtectedHomeNavigation();
  return <WeeklySchedulePanel navigateWhenAuthenticated={navigateWhenAuthenticated} user={user} />;
}
