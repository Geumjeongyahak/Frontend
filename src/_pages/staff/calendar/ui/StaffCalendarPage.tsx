"use client";

import { Button } from "@fsd/shared/ui";

import { EventEditorCard } from "./EventEditorCard";
import {
  StaffCalendarEvent,
  EventFormValues,
  EventRangeFormValues,
  weekDays,
  emojiOptions,
  monthlyPageSize,
  toIsoDate,
  getMonthGridRange,
  sortEvents,
  getMonthGrid,
  formatKoreanDate,
  formatMonthDayLabel,
  mapEventResponseToCalendarEvent,
  createDraftFromEvent,
  createEmptyEventDraft,
  createEmptyRangeDraft,
  buildCreateEventPayload,
  buildUpdateEventPayload,
  getDateRange,
  isRangeFormValid,
  getDayLabel,
} from "../model/calendarEvents";
import {
  Main,
  Stage,
  Content,
  HeaderRow,
  Title,
  AddButton,
  CalendarPanel,
  CalendarLoadingOverlay,
  CalendarLoadingBadge,
  MonthHeader,
  MonthButton,
  MonthText,
  YearText,
  WeekHeader,
  WeekDay,
  DateGrid,
  DateCell,
  DayNumber,
  EventStack,
  EventChip,
  EventIcon,
  EventTitle,
  MoreEvents,
  ModalBackdrop,
  ScheduleDialog,
  CreateDialog,
  DialogHeader,
  DialogHeaderActions,
  DialogTitle,
  TextActionButton,
  CloseButton,
  DialogBody,
  DetailList,
  DetailItem,
  DetailActions,
  ActionLink,
  DeleteLink,
  DetailEmoji,
  DetailDate,
  DetailTime,
  DetailTitle,
  DetailDescription,
  EmptyState,
  InlineAddButton,
  EditorCard,
  EditorEmojiRow,
  EditorEmojiButton,
  EditorEmoji,
  TimeRow,
  PeriodGrid,
  CreatePeriodRow,
  EditorField,
  EditorLabel,
  EditorInput,
  EditorTextarea,
  CreateEmojiPickerWrap,
  EmojiPickerPanel,
  EmojiOption,
  EditorActions,
} from "./calendar.styles";

import { useMemo, useState } from "react";
import type { ReactNode, SetStateAction } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconCalendarPlus,
  IconChevronLeft,
  IconChevronRight,
  IconPlus,
  IconX,
} from "@tabler/icons-react";
import { toast } from "react-toastify";
import {
  createEvent,
  deleteEvent,
  getAllEvents,
  updateEvent,
  eventQueryKeys,
} from "@fsd/entities/learning/event";
import { extractApiErrorMessage } from "@fsd/shared/api";
import type { AuthSessionStatus } from "@fsd/entities/organization/user";

export type StaffCalendarPageProps = {
  status: AuthSessionStatus;
  role?: string;
  sidebar: ReactNode;
  initialYear: number;
  initialMonth: number;
  initialSelectedDate?: string;
};

export function StaffCalendarPage({
  status,
  role,
  sidebar,
  initialYear,
  initialMonth,
  initialSelectedDate,
}: StaffCalendarPageProps) {
  const queryClient = useQueryClient();
  const isAdmin = status === "authenticated" && role === "ADMIN";

  const [visibleMonth, setVisibleMonth] = useState({ year: initialYear, month: initialMonth });
  const [eventState, setEventState] = useState<{
    source?: unknown;
    events: StaffCalendarEvent[];
  }>({ events: [] });
  const [selectedIsoDate, setSelectedIsoDate] = useState<string | null>(
    initialSelectedDate ?? null,
  );
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState<EventFormValues | null>(null);
  const [isInlineAdding, setIsInlineAdding] = useState(false);
  const [inlineDraft, setInlineDraft] = useState<EventFormValues | null>(null);
  const [emojiPickerTarget, setEmojiPickerTarget] = useState<"edit" | "inline" | "create" | null>(
    null,
  );
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createDraft, setCreateDraft] = useState<EventRangeFormValues>(() =>
    createEmptyRangeDraft(toIsoDate(new Date(initialYear, initialMonth - 1, 1))),
  );

  const todayIsoDate = useMemo(() => toIsoDate(new Date()), []);
  const monthRange = useMemo(
    () => getMonthGridRange(visibleMonth.year, visibleMonth.month),
    [visibleMonth.month, visibleMonth.year],
  );

  const eventsQuery = useQuery({
    queryKey: eventQueryKeys.monthly(monthRange.startIsoDate, monthRange.endIsoDate),
    queryFn: () =>
      getAllEvents({
        startDate: monthRange.startIsoDate,
        endDate: monthRange.endIsoDate,
        page: 0,
        size: monthlyPageSize,
      }),
    retry: false,
  });

  const queryEvents = useMemo(
    () =>
      sortEvents(
        (eventsQuery.data?.content ?? [])
          .map(mapEventResponseToCalendarEvent)
          .filter((event): event is StaffCalendarEvent => event !== null),
      ),
    [eventsQuery.data?.content],
  );
  const events = eventState.source === eventsQuery.data ? eventState.events : queryEvents;
  const setEvents = (updater: SetStateAction<StaffCalendarEvent[]>) => {
    setEventState((current) => {
      const baseEvents = current.source === eventsQuery.data ? current.events : queryEvents;
      return {
        source: eventsQuery.data,
        events: typeof updater === "function" ? updater(baseEvents) : updater,
      };
    });
  };

  const createEventMutation = useMutation({
    mutationFn: async (draft: EventRangeFormValues) => {
      const dates = getDateRange(draft.date, draft.endDate);

      return Promise.all(
        dates.map((date) =>
          createEvent(
            buildCreateEventPayload({
              ...draft,
              date,
            }),
          ),
        ),
      );
    },
    onSuccess: (createdEvents, draft) => {
      const mappedEvents = createdEvents
        .map(mapEventResponseToCalendarEvent)
        .filter((event): event is StaffCalendarEvent => event !== null);

      setEvents((current) => sortEvents([...current, ...mappedEvents]));
      setSelectedIsoDate(draft.date);
      setIsCreateModalOpen(false);
      setEmojiPickerTarget(null);
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "일정 추가에 실패했습니다."));
    },
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ eventId, draft }: { eventId: number; draft: EventFormValues }) =>
      updateEvent({ eventId }, buildUpdateEventPayload(draft)),
    onSuccess: (updatedEvent) => {
      const mappedEvent = mapEventResponseToCalendarEvent(updatedEvent);
      if (!mappedEvent) {
        return;
      }

      setEvents((current) =>
        sortEvents(current.map((event) => (event.id === mappedEvent.id ? mappedEvent : event))),
      );
      setEditingEventId(null);
      setEditingDraft(null);
      setEmojiPickerTarget(null);
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "일정 수정에 실패했습니다."));
    },
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: number) => deleteEvent({ eventId }),
    onSuccess: (_, eventId) => {
      setEvents((current) => sortEvents(current.filter((event) => event.id !== eventId)));
      if (editingEventId === eventId) {
        setEditingEventId(null);
        setEditingDraft(null);
        setEmojiPickerTarget(null);
      }
      queryClient.invalidateQueries({ queryKey: ["events"] });
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "일정 삭제에 실패했습니다."));
    },
  });

  const isMutationPending =
    createEventMutation.isPending || updateEventMutation.isPending || deleteEventMutation.isPending;

  const calendarDays = useMemo(
    () => getMonthGrid(visibleMonth.year, visibleMonth.month, todayIsoDate, events),
    [events, todayIsoDate, visibleMonth],
  );

  const selectedDay = useMemo(
    () => calendarDays.find((day) => day.isoDate === selectedIsoDate) ?? null,
    [calendarDays, selectedIsoDate],
  );

  const moveMonth = (offset: number) => {
    setVisibleMonth((current) => {
      const nextDate = new Date(current.year, current.month - 1 + offset, 1);

      return {
        year: nextDate.getFullYear(),
        month: nextDate.getMonth() + 1,
      };
    });
  };

  const openDailyModal = (isoDate: string) => {
    setSelectedIsoDate(isoDate);
    setIsEditMode(false);
    setEditingEventId(null);
    setEditingDraft(null);
    setIsInlineAdding(false);
    setInlineDraft(null);
    setEmojiPickerTarget(null);
  };

  const closeDailyModal = () => {
    setSelectedIsoDate(null);
    setIsEditMode(false);
    setEditingEventId(null);
    setEditingDraft(null);
    setIsInlineAdding(false);
    setInlineDraft(null);
    setEmojiPickerTarget(null);
  };

  const handleEditStart = (event: StaffCalendarEvent) => {
    setEditingEventId(event.id);
    setEditingDraft(createDraftFromEvent(event));
    setIsInlineAdding(false);
    setInlineDraft(null);
    setEmojiPickerTarget(null);
  };

  const handleEditComplete = () => {
    setIsEditMode(false);
    setEditingEventId(null);
    setEditingDraft(null);
    setIsInlineAdding(false);
    setInlineDraft(null);
    setEmojiPickerTarget(null);
  };

  const handleDelete = (eventId: number) => {
    deleteEventMutation.mutate(eventId);
  };

  const handleUpdateEvent = () => {
    if (!editingDraft || editingEventId === null) {
      return;
    }

    updateEventMutation.mutate({
      eventId: editingEventId,
      draft: editingDraft,
    });
  };

  const handleInlineAddStart = () => {
    if (!selectedIsoDate) {
      return;
    }

    setInlineDraft(createEmptyEventDraft(selectedIsoDate));
    setIsInlineAdding(true);
    setEditingEventId(null);
    setEditingDraft(null);
    setEmojiPickerTarget(null);
  };

  const handleInlineAddSubmit = () => {
    if (!inlineDraft) {
      return;
    }

    createEventMutation.mutate({
      ...inlineDraft,
      endDate: inlineDraft.date,
    });
    setIsInlineAdding(false);
    setInlineDraft(null);
  };

  const openCreateModal = () => {
    const defaultDate =
      selectedIsoDate ?? toIsoDate(new Date(visibleMonth.year, visibleMonth.month - 1, 1));
    setCreateDraft(createEmptyRangeDraft(defaultDate));
    setIsCreateModalOpen(true);
    setEmojiPickerTarget(null);
  };

  const handleCreateSubmit = () => {
    if (!isRangeFormValid(createDraft)) {
      return;
    }

    createEventMutation.mutate(createDraft);
  };

  return (
    <Main>
      <Stage>
        {sidebar}

        <Content>
          <HeaderRow>
            <Title>학사 일정</Title>
            {isAdmin ? (
              <AddButton type="button" onClick={openCreateModal}>
                <IconCalendarPlus aria-hidden="true" size={18} stroke={2.2} />새 일정 추가
              </AddButton>
            ) : null}
          </HeaderRow>

          <CalendarPanel aria-label={`${visibleMonth.year}년 ${visibleMonth.month}월 학사 일정`}>
            {eventsQuery.isLoading ? (
              <CalendarLoadingOverlay aria-live="polite">
                <CalendarLoadingBadge>월별 일정을 불러오는 중입니다.</CalendarLoadingBadge>
              </CalendarLoadingOverlay>
            ) : null}

            <MonthHeader>
              <MonthButton type="button" onClick={() => moveMonth(-1)} aria-label="이전 달 보기">
                <IconChevronLeft aria-hidden="true" size={22} stroke={2.4} />
              </MonthButton>
              <MonthText>
                <span>{visibleMonth.month}월</span>
                <YearText>{visibleMonth.year}</YearText>
              </MonthText>
              <MonthButton type="button" onClick={() => moveMonth(1)} aria-label="다음 달 보기">
                <IconChevronRight aria-hidden="true" size={22} stroke={2.4} />
              </MonthButton>
            </MonthHeader>

            <WeekHeader>
              {weekDays.map((day) => (
                <WeekDay key={day}>{day}</WeekDay>
              ))}
            </WeekHeader>

            <DateGrid>
              {calendarDays.map((day) => (
                <DateCell
                  key={day.isoDate}
                  type="button"
                  onClick={() => openDailyModal(day.isoDate)}
                  $isCurrentMonth={day.isCurrentMonth}
                  $isToday={day.isToday}
                  aria-label={`${formatKoreanDate(day.date)} ${day.events.length}개 일정`}
                >
                  <DayNumber $isCurrentMonth={day.isCurrentMonth}>{day.day}</DayNumber>
                  <EventStack>
                    {day.events.slice(0, 4).map((event) => (
                      <EventChip key={event.id} title={event.title}>
                        <EventIcon aria-hidden="true">{event.emoji}</EventIcon>
                        <EventTitle>{event.title}</EventTitle>
                      </EventChip>
                    ))}
                    {day.events.length > 4 ? (
                      <MoreEvents>+{day.events.length - 4}개</MoreEvents>
                    ) : null}
                  </EventStack>
                </DateCell>
              ))}
            </DateGrid>
          </CalendarPanel>
        </Content>
      </Stage>

      {selectedDay ? (
        <ModalBackdrop onClick={closeDailyModal}>
          <ScheduleDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-detail-title"
            onClick={(event) => event.stopPropagation()}
          >
            <DialogHeader>
              <DialogTitle id="calendar-detail-title">
                {selectedDay.date.getMonth() + 1}월 {selectedDay.date.getDate()}일{" "}
                {getDayLabel(selectedDay.date)}요일
              </DialogTitle>

              <DialogHeaderActions>
                {isAdmin ? (
                  isEditMode ? (
                    <Button
                      type="button"
                      $variant="edit"
                      onClick={handleEditComplete}
                      disabled={isMutationPending}
                    >
                      편집 완료
                    </Button>
                  ) : (
                    <TextActionButton type="button" onClick={() => setIsEditMode(true)}>
                      편집
                    </TextActionButton>
                  )
                ) : null}

                <CloseButton type="button" onClick={closeDailyModal} aria-label="상세 일정 닫기">
                  <IconX aria-hidden="true" size={20} stroke={2.2} />
                </CloseButton>
              </DialogHeaderActions>
            </DialogHeader>

            <DialogBody>
              {isEditMode && isInlineAdding && inlineDraft ? (
                <EventEditorCard
                  draft={inlineDraft}
                  submitLabel="추가하기"
                  isSubmitting={createEventMutation.isPending}
                  onChange={(field, value) =>
                    setInlineDraft((current) =>
                      current ? { ...current, [field]: value } : current,
                    )
                  }
                  onSubmit={handleInlineAddSubmit}
                  onEmojiToggle={() =>
                    setEmojiPickerTarget((current) => (current === "inline" ? null : "inline"))
                  }
                  emojiPickerOpen={emojiPickerTarget === "inline"}
                  onEmojiSelect={(emoji) => {
                    setInlineDraft((current) => (current ? { ...current, emoji } : current));
                    setEmojiPickerTarget(null);
                  }}
                  onCancel={() => {
                    setIsInlineAdding(false);
                    setInlineDraft(null);
                    setEmojiPickerTarget(null);
                  }}
                />
              ) : null}

              {selectedDay.events.length > 0 ? (
                <DetailList>
                  {selectedDay.events.map((event) =>
                    editingEventId === event.id && editingDraft ? (
                      <EventEditorCard
                        key={event.id}
                        draft={editingDraft}
                        submitLabel="수정 완료"
                        isSubmitting={updateEventMutation.isPending}
                        onChange={(field, value) =>
                          setEditingDraft((current) =>
                            current ? { ...current, [field]: value } : current,
                          )
                        }
                        onSubmit={handleUpdateEvent}
                        onEmojiToggle={() =>
                          setEmojiPickerTarget((current) => (current === "edit" ? null : "edit"))
                        }
                        emojiPickerOpen={emojiPickerTarget === "edit"}
                        onEmojiSelect={(emoji) => {
                          setEditingDraft((current) => (current ? { ...current, emoji } : current));
                          setEmojiPickerTarget(null);
                        }}
                        onCancel={() => {
                          setEditingEventId(null);
                          setEditingDraft(null);
                          setEmojiPickerTarget(null);
                        }}
                      />
                    ) : (
                      <DetailItem key={event.id}>
                        {isAdmin && isEditMode ? (
                          <DetailActions>
                            <ActionLink
                              type="button"
                              onClick={() => handleEditStart(event)}
                              disabled={isMutationPending}
                            >
                              수정
                            </ActionLink>
                            <DeleteLink
                              type="button"
                              onClick={() => handleDelete(event.id)}
                              disabled={isMutationPending}
                            >
                              삭제
                            </DeleteLink>
                          </DetailActions>
                        ) : null}
                        <DetailEmoji>{event.emoji}</DetailEmoji>
                        <DetailDate>{formatMonthDayLabel(event.date)}</DetailDate>
                        {event.timeLabel ? <DetailTime>{event.timeLabel}</DetailTime> : null}
                        <DetailTitle>{event.title}</DetailTitle>
                        <DetailDescription>{event.description || "설명 없음"}</DetailDescription>
                      </DetailItem>
                    ),
                  )}
                </DetailList>
              ) : !isInlineAdding ? (
                <EmptyState>등록된 상세 일정이 없습니다.</EmptyState>
              ) : null}

              {isAdmin && isEditMode ? (
                <InlineAddButton
                  type="button"
                  onClick={handleInlineAddStart}
                  disabled={isInlineAdding || isMutationPending}
                >
                  <IconPlus aria-hidden="true" size={22} stroke={2.4} />
                </InlineAddButton>
              ) : null}
            </DialogBody>
          </ScheduleDialog>
        </ModalBackdrop>
      ) : null}

      {isCreateModalOpen ? (
        <ModalBackdrop onClick={() => setIsCreateModalOpen(false)}>
          <CreateDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-create-title"
            onClick={(event) => event.stopPropagation()}
          >
            <DialogHeader>
              <DialogTitle id="calendar-create-title">새 일정 추가</DialogTitle>
              <CloseButton
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                aria-label="새 일정 추가 닫기"
              >
                <IconX aria-hidden="true" size={20} stroke={2.2} />
              </CloseButton>
            </DialogHeader>

            <DialogBody>
              <EditorCard>
                <EditorEmojiRow>
                  <EditorEmojiButton
                    type="button"
                    onClick={() =>
                      setEmojiPickerTarget((current) => (current === "create" ? null : "create"))
                    }
                    aria-label="이모지 선택"
                  >
                    <EditorEmoji>{createDraft.emoji}</EditorEmoji>
                  </EditorEmojiButton>
                </EditorEmojiRow>

                {emojiPickerTarget === "create" ? (
                  <CreateEmojiPickerWrap>
                    <EmojiPickerPanel>
                      {emojiOptions.map((emoji) => (
                        <EmojiOption
                          key={emoji}
                          type="button"
                          onClick={() => {
                            setCreateDraft((current) => ({ ...current, emoji }));
                            setEmojiPickerTarget(null);
                          }}
                          aria-label={`${emoji} 선택`}
                        >
                          {emoji}
                        </EmojiOption>
                      ))}
                    </EmojiPickerPanel>
                  </CreateEmojiPickerWrap>
                ) : null}

                <CreatePeriodRow>
                  <PeriodGrid>
                    <EditorField>
                      <EditorLabel>기간 시작</EditorLabel>
                      <EditorInput
                        type="date"
                        value={createDraft.date}
                        onChange={(event) =>
                          setCreateDraft((current) => ({ ...current, date: event.target.value }))
                        }
                      />
                    </EditorField>

                    <EditorField>
                      <EditorLabel>기간 종료</EditorLabel>
                      <EditorInput
                        type="date"
                        value={createDraft.endDate}
                        onChange={(event) =>
                          setCreateDraft((current) => ({ ...current, endDate: event.target.value }))
                        }
                      />
                    </EditorField>
                  </PeriodGrid>
                </CreatePeriodRow>

                <TimeRow>
                  <EditorField>
                    <EditorLabel>시작 시간</EditorLabel>
                    <EditorInput
                      type="time"
                      value={createDraft.startTime}
                      onChange={(event) =>
                        setCreateDraft((current) => ({ ...current, startTime: event.target.value }))
                      }
                    />
                  </EditorField>
                  <EditorField>
                    <EditorLabel>종료 시간</EditorLabel>
                    <EditorInput
                      type="time"
                      value={createDraft.endTime}
                      onChange={(event) =>
                        setCreateDraft((current) => ({ ...current, endTime: event.target.value }))
                      }
                    />
                  </EditorField>
                </TimeRow>

                <EditorField>
                  <EditorLabel>제목</EditorLabel>
                  <EditorInput
                    type="text"
                    value={createDraft.title}
                    onChange={(event) =>
                      setCreateDraft((current) => ({ ...current, title: event.target.value }))
                    }
                    placeholder="일정 제목을 입력하세요."
                  />
                </EditorField>

                <EditorField>
                  <EditorLabel>내용</EditorLabel>
                  <EditorTextarea
                    value={createDraft.description}
                    onChange={(event) =>
                      setCreateDraft((current) => ({
                        ...current,
                        description: event.target.value,
                      }))
                    }
                    placeholder="일정 내용을 입력하세요."
                  />
                </EditorField>

                <EditorActions>
                  <Button
                    type="button"
                    $variant="neutral"
                    onClick={() => setIsCreateModalOpen(false)}
                    disabled={createEventMutation.isPending}
                  >
                    취소
                  </Button>
                  <Button
                    type="button"
                    $variant="edit"
                    onClick={handleCreateSubmit}
                    disabled={!isRangeFormValid(createDraft) || createEventMutation.isPending}
                  >
                    추가하기
                  </Button>
                </EditorActions>
              </EditorCard>
            </DialogBody>
          </CreateDialog>
        </ModalBackdrop>
      ) : null}
    </Main>
  );
}
