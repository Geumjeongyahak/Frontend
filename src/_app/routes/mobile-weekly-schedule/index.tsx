"use client";

import { configureAuth } from "../../bootstrap";

import { useProtectedHomeNavigation } from "@fsd/_pages/public/home";
import { MobileWeeklySchedulePage } from "@fsd/_pages/mobile/weekly-schedule";

configureAuth();

export default function MobileWeeklySchedulePageEntry() {
  const { isAuthenticated, isAuthLoading } = useProtectedHomeNavigation();
  return (
    <MobileWeeklySchedulePage isAuthenticated={isAuthenticated} isAuthLoading={isAuthLoading} />
  );
}
