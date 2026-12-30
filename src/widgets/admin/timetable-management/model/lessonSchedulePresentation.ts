import type { ClassroomListItemDto } from "@fsd/entities/organization/classroom";
import type { SubjectDayOfWeek } from "@fsd/entities/learning/subject";
import { colors } from "@fsd/shared/config";

export const WEEKDAY_COLUMNS: { value: SubjectDayOfWeek; label: string }[] = [
  { value: "MONDAY", label: "월" },
  { value: "TUESDAY", label: "화" },
  { value: "WEDNESDAY", label: "수" },
  { value: "THURSDAY", label: "목" },
  { value: "FRIDAY", label: "금" },
];

export const WEEKEND_COLUMNS: { value: SubjectDayOfWeek; label: string }[] = [
  { value: "SATURDAY", label: "토" },
];

export const DISPLAY_PERIODS = [1, 2, 3] as const;
export const PERIOD_COLOR_STORAGE_KEY = "adminLessonSchedulePeriodColors";

export type PeriodNumber = (typeof DISPLAY_PERIODS)[number];
export type PeriodColorMap = Record<PeriodNumber, string>;

export const DEFAULT_PERIOD_COLORS: PeriodColorMap = {
  1: colors.noticeSoft,
  2: "#e7e9ff",
  3: "#e6f6ea",
};

export const PERIOD_COLOR_TEXT: PeriodColorMap = {
  1: "#9d2e28",
  2: "#3c48c7",
  3: "#26964a",
};

export type ScheduleCellSelection = {
  classroom: ClassroomListItemDto;
  dayOfWeek: SubjectDayOfWeek;
  dayLabel: string;
};

export type MonthRange = { from: string; to: string };
