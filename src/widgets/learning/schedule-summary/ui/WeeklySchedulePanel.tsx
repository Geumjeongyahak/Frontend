"use client";

import dayjs from "dayjs";
import isoWeek from "dayjs/plugin/isoWeek";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  getAllEvents,
  filterEventsInDateRange,
  eventQueryKeys,
} from "@fsd/entities/learning/event";
import type { UserResponseDto } from "@fsd/entities/organization/user";
import { WeeklyScheduleCard } from "./WeeklyScheduleCard";
import { mapLessonsToWeeklySchedule } from "../model/mapLessonsToWeeklySchedule";

dayjs.extend(isoWeek);

export function WeeklySchedulePanel({
  navigateWhenAuthenticated,
  user,
}: {
  navigateWhenAuthenticated: (href: string) => void;
  user: UserResponseDto | null | undefined;
}) {
  const router = useRouter();
  const from = dayjs().startOf("isoWeek").format("YYYY-MM-DD");
  const to = dayjs().endOf("isoWeek").format("YYYY-MM-DD");

  const { data: eventsPage } = useQuery({
    queryKey: eventQueryKeys.weekly(from, to),
    queryFn: () => getAllEvents({ page: 0, size: 100 }),
    retry: false,
  });
  const weeklyEvents = useMemo(
    () => filterEventsInDateRange(eventsPage?.content ?? [], from, to),
    [eventsPage?.content, from, to],
  );

  const weeklySchedule = mapLessonsToWeeklySchedule(
    user?.teacherAssignments ?? [],
    weeklyEvents,
    from,
  );

  return (
    <WeeklyScheduleCard
      schedule={weeklySchedule}
      onViewAllClick={() => router.push("/staff/calendar")}
      onEventClick={(date) => navigateWhenAuthenticated(`/staff/calendar?date=${date}`)}
    />
  );
}
