"use client";

import { WeeklySchedulePanel } from "@fsd/widgets/learning/schedule-summary";
import { useProtectedHomeNavigation } from "../model/useProtectedHomeNavigation";

export function HomeWeeklySchedulePanel() {
  const { navigateWhenAuthenticated, user } = useProtectedHomeNavigation();
  return <WeeklySchedulePanel navigateWhenAuthenticated={navigateWhenAuthenticated} user={user} />;
}
