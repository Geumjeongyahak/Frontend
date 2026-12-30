"use client";
import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { IconCalendarMonth } from "@tabler/icons-react";
import {
  isClassroomType,
  sortClassrooms,
  classroomQueryKeys,
  getClassrooms,
} from "@fsd/entities/organization/classroom";
import { getLessons, lessonQueryKeys } from "@fsd/entities/learning/lesson";
import {
  getSubjects,
  subjectQueryKeys,
  filterActiveSubjects,
} from "@fsd/entities/learning/subject";
import type { AuthSessionStatus } from "@fsd/entities/organization/user";
import {
  WEEKDAY_COLUMNS,
  WEEKEND_COLUMNS,
  getWeekRange,
  formatWeekNavigatorLabel,
} from "@fsd/widgets/learning/weekly-schedule";
import { openDatePicker } from "@fsd/shared/lib";
import type { ScheduleCellSelection } from "../model/scheduleCellSelection";
import { ScheduleTable } from "./ScheduleTable";
import { ScheduleDetailDialog } from "./ScheduleDetailDialog";
import {
  PageSection,
  HeaderRow,
  HeaderCopy,
  Title,
  Description,
  ScheduleShell,
  WeekNavigator,
  WeekArrowButton,
  WeekNavigatorLabel,
  DatePickerWrap,
  CalendarButton,
  HiddenDateInput,
  StateText,
  ScheduleStack,
  ScheduleContentTrack,
} from "./weeklySchedule.styles";
export function WeeklySchedulePage({ authStatus }: { authStatus: AuthSessionStatus }) {
  const isAuthenticated = authStatus === "authenticated";
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [selectedCell, setSelectedCell] = useState<ScheduleCellSelection | null>(null);
  const weekRange = useMemo(() => getWeekRange(anchorDate), [anchorDate]);
  const datePickerRef = useRef<HTMLInputElement | null>(null);

  const classroomsQuery = useQuery({
    queryKey: classroomQueryKeys.list(),
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
    enabled: isAuthenticated,
  });

  const subjectsQuery = useQuery({
    queryKey: subjectQueryKeys.admin.subjects(),
    queryFn: () => getSubjects(),
    enabled: isAuthenticated,
  });

  const lessonsQuery = useQuery({
    queryKey: lessonQueryKeys.weekly(weekRange.from, weekRange.to),
    queryFn: () => getLessons({ from: weekRange.from, to: weekRange.to }),
    enabled: isAuthenticated,
  });

  const classrooms = useMemo(
    () => sortClassrooms(classroomsQuery.data?.content ?? []),
    [classroomsQuery.data?.content],
  );
  const subjects = useMemo(() => {
    const items = Array.isArray(subjectsQuery.data) ? subjectsQuery.data : [];
    return filterActiveSubjects(items);
  }, [subjectsQuery.data]);

  const weekdayClassrooms = classrooms.filter((classroom) => isClassroomType(classroom, "WEEKDAY"));
  const weekendClassrooms = classrooms.filter((classroom) => isClassroomType(classroom, "WEEKEND"));
  const hasClassrooms = weekdayClassrooms.length > 0 || weekendClassrooms.length > 0;
  const requiresLogin = authStatus !== "loading" && !isAuthenticated;
  const isBaseLoading =
    authStatus === "loading" ||
    (isAuthenticated && (classroomsQuery.isLoading || subjectsQuery.isLoading));
  const isBaseError = isAuthenticated && (classroomsQuery.isError || subjectsQuery.isError);

  return (
    <PageSection>
      <HeaderRow>
        <HeaderCopy>
          <Title>시간표</Title>
          <Description>
            {weekRange.from} ~ {weekRange.to}
          </Description>
        </HeaderCopy>
        <WeekNavigator aria-label="주간 시간표 이동">
          <WeekArrowButton
            type="button"
            onClick={() => setAnchorDate(dayjs(anchorDate).subtract(1, "week").toDate())}
            aria-label="이전 주"
          >
            ◀
          </WeekArrowButton>
          <WeekNavigatorLabel
            type="button"
            onClick={() => setAnchorDate(new Date())}
            aria-label="이번 주로 이동"
          >
            {formatWeekNavigatorLabel(weekRange.from)}
          </WeekNavigatorLabel>
          <WeekArrowButton
            type="button"
            onClick={() => setAnchorDate(dayjs(anchorDate).add(1, "week").toDate())}
            aria-label="다음 주"
          >
            ▶
          </WeekArrowButton>
          <DatePickerWrap>
            <CalendarButton
              type="button"
              aria-label="날짜 선택"
              onClick={() => openDatePicker(datePickerRef.current)}
            >
              <IconCalendarMonth className="calendar-icon" stroke={1.8} />
            </CalendarButton>
            <HiddenDateInput
              ref={datePickerRef}
              type="date"
              value={dayjs(anchorDate).format("YYYY-MM-DD")}
              onChange={(event) => {
                if (!event.target.value) return;
                setAnchorDate(dayjs(event.target.value).toDate());
              }}
            />
          </DatePickerWrap>
        </WeekNavigator>
      </HeaderRow>

      {isBaseLoading ? <StateText>시간표를 불러오는 중입니다.</StateText> : null}
      {requiresLogin ? <StateText>로그인이 필요합니다.</StateText> : null}
      {isBaseError ? <StateText role="alert">시간표를 불러오지 못했습니다.</StateText> : null}
      {!requiresLogin && !isBaseLoading && !isBaseError && lessonsQuery.isError ? (
        <StateText role="alert">시간표를 불러오지 못했습니다.</StateText>
      ) : null}
      {!requiresLogin && !isBaseLoading && !isBaseError && !hasClassrooms ? (
        <StateText>주중 또는 주말 분반이 없습니다.</StateText>
      ) : null}
      {!requiresLogin &&
      !isBaseLoading &&
      !isBaseError &&
      !lessonsQuery.isError &&
      hasClassrooms ? (
        <ScheduleShell>
          <ScheduleStack>
            <ScheduleContentTrack>
              <ScheduleTable
                title="주중 시간표"
                classrooms={weekdayClassrooms}
                subjects={subjects}
                columns={WEEKDAY_COLUMNS}
                weekStartDate={weekRange.from}
                lessons={lessonsQuery.data ?? []}
                onSelectCell={setSelectedCell}
              />
              <ScheduleTable
                title="주말 시간표"
                classrooms={weekendClassrooms}
                subjects={subjects}
                columns={WEEKEND_COLUMNS}
                weekStartDate={weekRange.from}
                lessons={lessonsQuery.data ?? []}
                onSelectCell={setSelectedCell}
              />
            </ScheduleContentTrack>
          </ScheduleStack>
        </ScheduleShell>
      ) : null}

      {selectedCell ? (
        <ScheduleDetailDialog cell={selectedCell} onClose={() => setSelectedCell(null)} />
      ) : null}
    </PageSection>
  );
}
