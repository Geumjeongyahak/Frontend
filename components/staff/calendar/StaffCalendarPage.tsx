"use client";

import { StaffCalendarPage as CalendarPage } from "@fsd/_pages/staff/calendar";
import StaffSidebar from "@/components/staff/common/StaffSidebar";
import { useAuthSession } from "@/hooks/useAuthSession";

type StaffCalendarPageProps = {
  initialYear: number;
  initialMonth: number;
  initialSelectedDate?: string;
};

export default function StaffCalendarPage(props: StaffCalendarPageProps) {
  const { status, user } = useAuthSession();

  return <CalendarPage {...props} status={status} role={user?.role} sidebar={<StaffSidebar />} />;
}
