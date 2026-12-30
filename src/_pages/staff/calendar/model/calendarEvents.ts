import type {
  CreateEventRequestDto,
  EventResponseDto,
  UpdateEventRequestDto,
} from "@fsd/entities/learning/event";

export type StaffCalendarEvent = {
  id: number;
  date: string;
  title: string;
  emoji: string;
  startTime: string;
  endTime: string;
  timeLabel: string;
  description: string;
};

export type EventFormValues = {
  date: string;
  startTime: string;
  endTime: string;
  title: string;
  description: string;
  emoji: string;
};

export type EventRangeFormValues = EventFormValues & {
  endDate: string;
};

export const weekDays = ["월", "화", "수", "목", "금", "토", "일"];
export const emojiOptions = ["📌", "🔴", "📝", "📚", "🎉", "🔄", "🚫", "🛠️", "📍", "✅"];
export const defaultEmoji = "📌";
export const monthlyPageSize = 100;

export function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function getMondayStartIndex(date: Date) {
  return (date.getDay() + 6) % 7;
}

export function getMonthGridRange(year: number, month: number) {
  const firstDate = new Date(year, month - 1, 1);
  const startDate = new Date(firstDate);
  startDate.setDate(firstDate.getDate() - getMondayStartIndex(firstDate));

  const lastDate = new Date(year, month, 0);
  const lastGridDate = new Date(lastDate);
  lastGridDate.setDate(lastDate.getDate() + (6 - getMondayStartIndex(lastDate)));

  return {
    startDate,
    endDate: lastGridDate,
    startIsoDate: toIsoDate(startDate),
    endIsoDate: toIsoDate(lastGridDate),
  };
}

export function getStartMinutes(startTime: string) {
  if (!startTime) {
    return Number.MAX_SAFE_INTEGER;
  }

  const [hours, minutes = "0"] = startTime.split(":");

  return Number(hours) * 60 + Number(minutes);
}

export function sortEvents(events: StaffCalendarEvent[]) {
  return [...events].sort((left, right) => {
    if (left.date !== right.date) {
      return left.date.localeCompare(right.date);
    }

    return getStartMinutes(left.startTime) - getStartMinutes(right.startTime);
  });
}

export function getMonthGrid(
  year: number,
  month: number,
  todayIsoDate: string,
  events: StaffCalendarEvent[],
) {
  const { startDate, endDate } = getMonthGridRange(year, month);
  const dayCount =
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;

  return Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(startDate);
    date.setDate(startDate.getDate() + index);
    const isoDate = toIsoDate(date);

    return {
      date,
      isoDate,
      day: date.getDate(),
      isCurrentMonth: date.getMonth() === month - 1,
      isToday: isoDate === todayIsoDate,
      events: events.filter((event) => event.date === isoDate),
    };
  });
}

export function formatKoreanDate(date: Date) {
  return `${date.getFullYear()}년 ${date.getMonth() + 1}월 ${date.getDate()}일`;
}

export function formatMonthDayLabel(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  return `${month}월 ${day}일 ${weekDays[getMondayStartIndex(date)]}요일`;
}

export function getDateFromIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function toFormTime(time?: string) {
  return time ? time.slice(0, 5) : "";
}

export function toApiTime(time?: string) {
  return time ? `${time}:00` : undefined;
}

export function formatEventTimeLabel(startTime: string, endTime: string) {
  if (startTime && endTime) {
    return `${startTime} - ${endTime}`;
  }

  return startTime || "";
}

export function splitEmojiFromTitle(title?: string) {
  const normalizedTitle = title?.trim() ?? "";
  const matchedEmoji = emojiOptions.find(
    (emoji) => normalizedTitle.startsWith(`${emoji} `) || normalizedTitle.startsWith(emoji),
  );

  if (!matchedEmoji) {
    return {
      emoji: defaultEmoji,
      title: normalizedTitle,
    };
  }

  const strippedTitle = normalizedTitle.startsWith(`${matchedEmoji} `)
    ? normalizedTitle.slice(matchedEmoji.length + 1)
    : normalizedTitle.slice(matchedEmoji.length);

  return {
    emoji: matchedEmoji,
    title: strippedTitle.trim(),
  };
}

export function decorateEventTitle(title: string, emoji: string) {
  const trimmedTitle = title.trim();
  if (!trimmedTitle) {
    return emoji;
  }

  const { title: strippedTitle } = splitEmojiFromTitle(trimmedTitle);
  return `${emoji} ${strippedTitle || trimmedTitle}`.trim();
}

export function createFallbackEventId(
  eventDate: string,
  title: string,
  startTime?: string,
  endTime?: string,
) {
  const seed = `${eventDate}|${title}|${startTime ?? ""}|${endTime ?? ""}`;
  let hash = 0;

  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) | 0;
  }

  return -Math.abs(hash || 1);
}

export function mapEventResponseToCalendarEvent(
  event: EventResponseDto,
): StaffCalendarEvent | null {
  const rawEvent = event as EventResponseDto & Record<string, unknown>;
  const eventDate =
    typeof event.eventDate === "string"
      ? event.eventDate
      : typeof rawEvent.date === "string"
        ? rawEvent.date
        : typeof rawEvent.startDate === "string"
          ? rawEvent.startDate
          : undefined;
  const rawTitle =
    typeof event.title === "string"
      ? event.title
      : typeof rawEvent.name === "string"
        ? rawEvent.name
        : typeof rawEvent.eventName === "string"
          ? rawEvent.eventName
          : "기관 일정";
  const numericId =
    typeof event.id === "number"
      ? event.id
      : typeof event.id === "string" && Number.isFinite(Number(event.id))
        ? Number(event.id)
        : createFallbackEventId(
            eventDate ?? "",
            rawTitle,
            typeof event.startTime === "string" ? event.startTime : undefined,
            typeof event.endTime === "string" ? event.endTime : undefined,
          );

  if (!eventDate) {
    return null;
  }

  const { emoji, title } = splitEmojiFromTitle(rawTitle);
  const startTime = toFormTime(event.startTime);
  const endTime = toFormTime(event.endTime);

  return {
    id: numericId,
    date: eventDate,
    title: title || rawTitle,
    emoji,
    startTime,
    endTime,
    timeLabel: formatEventTimeLabel(startTime, endTime),
    description: event.description ?? "",
  };
}

export function createDraftFromEvent(event: StaffCalendarEvent): EventFormValues {
  return {
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    title: event.title,
    description: event.description,
    emoji: event.emoji,
  };
}

export function createEmptyEventDraft(date: string): EventFormValues {
  return {
    date,
    startTime: "",
    endTime: "",
    title: "",
    description: "",
    emoji: defaultEmoji,
  };
}

export function createEmptyRangeDraft(date: string): EventRangeFormValues {
  return {
    ...createEmptyEventDraft(date),
    endDate: date,
  };
}

export function buildCreateEventPayload(draft: EventFormValues): CreateEventRequestDto {
  return {
    title: decorateEventTitle(draft.title, draft.emoji),
    description: draft.description.trim(),
    eventDate: draft.date,
    startTime: toApiTime(draft.startTime),
    endTime: toApiTime(draft.endTime),
  };
}

export function buildUpdateEventPayload(draft: EventFormValues): UpdateEventRequestDto {
  return {
    title: decorateEventTitle(draft.title, draft.emoji),
    description: draft.description.trim(),
    eventDate: draft.date,
    startTime: toApiTime(draft.startTime),
    endTime: toApiTime(draft.endTime),
  };
}

export function getDateRange(startDate: string, endDate: string) {
  const result: string[] = [];
  const current = getDateFromIsoDate(startDate);
  const end = getDateFromIsoDate(endDate);

  while (current.getTime() <= end.getTime()) {
    result.push(toIsoDate(current));
    current.setDate(current.getDate() + 1);
  }

  return result;
}

export function isTimeRangeValid(startTime: string, endTime: string) {
  return (!startTime && !endTime) || Boolean(startTime && endTime);
}

export function isEventFormValid(draft: EventFormValues) {
  return Boolean(
    draft.date && draft.title.trim() && isTimeRangeValid(draft.startTime, draft.endTime),
  );
}

export function isRangeFormValid(draft: EventRangeFormValues) {
  return (
    isEventFormValid(draft) &&
    Boolean(draft.endDate) &&
    draft.date.localeCompare(draft.endDate) <= 0
  );
}

export function getDayLabel(date: Date) {
  return weekDays[getMondayStartIndex(date)];
}
