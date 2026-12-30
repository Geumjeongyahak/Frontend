"use client";

import { useAuthSession } from "../../session";
import { useRequireLogin } from "@fsd/features/auth/require-login";
import { MobileWeeklySchedulePage } from "@fsd/_pages/mobile/weekly-schedule";

export default function MobileWeeklySchedulePageEntry() {
  const { status, refreshSession } = useAuthSession();
  const { isAuthenticated, isAuthLoading } = useRequireLogin({ status, refreshSession });
  return (
    <MobileWeeklySchedulePage isAuthenticated={isAuthenticated} isAuthLoading={isAuthLoading} />
  );
}
