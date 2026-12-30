"use client";

import { StaffCalendarPage as CalendarPage } from "@fsd/_pages/staff/calendar";
import StaffSidebar from "../../navigation/staff-sidebar";
import { useAuthSession } from "../../session";

type StaffCalendarPageProps = {
  initialYear: number;
  initialMonth: number;
  initialSelectedDate?: string;
};

export default function StaffCalendarPage(props: StaffCalendarPageProps) {
  const { status, user } = useAuthSession();

  return <CalendarPage {...props} status={status} role={user?.role} sidebar={<StaffSidebar />} />;
}
