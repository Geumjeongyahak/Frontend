export type Notice = {
  id: number;
  title: string;
  date: string;
};

export type MeetingRecord = {
  id: number;
  title: string;
  date: string;
};

export type EventPhoto = {
  id: number;
  title: string;
  date: string;
  imageUrl: string;
};

export type { WeeklyScheduleDay, WeeklyScheduleItem } from "@fsd/widgets/learning/schedule-summary";

export type HeaderDropdownMenu = {
  label: string;
  href: string;
  items: {
    label: string;
    href: string;
  }[];
};
