"use client";

import {
  NavigatorCard,
  TableStack,
  HeaderTopRow,
  HeaderCopy,
  HeaderBottomRow,
  PanelTitle,
  Description,
  WeekNavigator,
  WeekArrowButton,
  WeekNavigatorLabel,
  DatePickerWrap,
  CalendarButton,
  HiddenDateInput,
  TableBlock,
  TableTitle,
  TableScroll,
  ScheduleGrid,
  RowFragment,
  HeaderCell,
  HeaderDay,
  HeaderDate,
  ClassroomCell,
  ClassroomName,
  ClassroomTypeText,
  ScheduleCellButton,
  TeacherRow,
  StatusPill,
  TeacherName,
  ExchangeDateText,
  PeriodList,
  PeriodItem,
  PeriodBadge,
  SubjectBlock,
  SubjectNameText,
  StatePanel,
  StateTitle,
  StateText,
  PrimaryActionButton,
  ModalBackdrop,
  ModalDialog,
  ModalHeader,
  ModalHeaderContent,
  ModalTitleRow,
  ModalTitle,
  ModalStatusPill,
  ModalDescription,
  CloseButton,
  ModalPeriodList,
  ModalPeriodCard,
  ModalPeriodHeading,
  ModalPeriodSubject,
  ModalPeriodTime,
} from "./mobileWeeklySchedule.styles";
import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import dayjs from "dayjs";
import { useRouter } from "next/navigation";
import { IconCalendarMonth } from "@tabler/icons-react";
import {
  getClassrooms,
  getClassroomId,
  isClassroomType,
  sortClassrooms,
  formatClassroomTypeLabel,
  classroomQueryKeys,
  type ClassroomListItemDto,
  type ClassroomType,
} from "@fsd/entities/organization/classroom";
import {
  getLessons,
  lessonQueryKeys,
  type LessonSummaryResponseDto,
} from "@fsd/entities/learning/lesson";
import {
  getSubjects,
  subjectQueryKeys,
  filterActiveSubjects,
  formatSubjectDateRange,
  getPeriodSubject,
  getSubjectsForCell,
  type SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";
import { AuthStatusSpinner, MobileRequestShell } from "@fsd/shared/ui";
import {
  DISPLAY_PERIODS,
  WEEKDAY_COLUMNS,
  WEEKEND_COLUMNS,
  buildScheduleOverrides,
  formatTeacherAttendanceTime,
  formatWeeklyScheduleStatusLabel,
  formatRelatedLessonDate,
  getDateForColumn,
  getWeekRange,
  type WeeklyScheduleAttendanceStatus,
  type WeeklyScheduleLessonStatus,
  type WeeklyScheduleOverride,
  getTeacherName,
  hasAssignedTeacher,
  formatSubjectName,
  formatWeekNavigatorLabel,
  formatHeaderDate,
  getLessonTimeRange,
  getLessonForCell,
} from "@fsd/widgets/learning/weekly-schedule";
import { openDatePicker } from "@fsd/shared/lib";

type ScheduleCellSelection = {
  classroomName: string;
  classroomType?: ClassroomType;
  status?: WeeklyScheduleOverride["status"];
  lessonStatus?: WeeklyScheduleLessonStatus;
  attendanceStatus?: WeeklyScheduleAttendanceStatus;
  assignmentDateRange?: string;
  relatedDate?: string;
  attendedAt?: string;
  checkedOutAt?: string;
  date: string;
  dayLabel: string;
  teacherName: string;
  periods: Array<{
    period: number;
    subjectName: string;
    startTime?: string;
    endTime?: string;
  }>;
};

type ScheduleTableProps = {
  title: string;
  classrooms: ClassroomListItemDto[];
  subjects: SubjectDetailResponseDto[];
  columns: typeof WEEKDAY_COLUMNS | typeof WEEKEND_COLUMNS;
  weekStartDate: string;
  lessons: LessonSummaryResponseDto[];
  onSelectCell: (selection: ScheduleCellSelection) => void;
};

function ScheduleTable({
  title,
  classrooms,
  subjects,
  columns,
  weekStartDate,
  lessons,
  onSelectCell,
}: ScheduleTableProps) {
  return (
    <TableBlock>
      <TableTitle>{title}</TableTitle>
      <TableScroll>
        <ScheduleGrid $columns={columns.length + 1}>
          <HeaderCell aria-label="분반" />
          {columns.map((column) => (
            <HeaderCell key={column.value}>
              <HeaderDay>{column.label}</HeaderDay>
              <HeaderDate>{formatHeaderDate(weekStartDate, column.isoWeekday)}</HeaderDate>
            </HeaderCell>
          ))}

          {classrooms.map((classroom) => {
            const classroomId = getClassroomId(classroom);

            return (
              <RowFragment key={classroomId ?? classroom.name}>
                <ClassroomCell>
                  <ClassroomName>{classroom.name ?? "이름 없음"}</ClassroomName>
                  <ClassroomTypeText>{formatClassroomTypeLabel(classroom.type)}</ClassroomTypeText>
                </ClassroomCell>

                {columns.map((column) => {
                  const date = getDateForColumn(weekStartDate, column.isoWeekday);
                  const cellSubjects = getSubjectsForCell(
                    subjects,
                    classroomId,
                    column.value,
                    date,
                  );
                  const overrides = buildScheduleOverrides(
                    cellSubjects,
                    lessons,
                    classroomId,
                    date,
                  );
                  const firstOverride = [...overrides.values()][0];
                  const firstStatusOverride = [...overrides.values()].find(
                    (override) => override.status,
                  );
                  // 과목 기간이 바뀌어도 그날 수업 기록이 있으면 그 교사·과목으로 그린다
                  const hasRegisteredSubject = cellSubjects.length > 0 || overrides.size > 0;
                  const hasTeacher = hasAssignedTeacher(cellSubjects, firstOverride);
                  const firstExchangeDate =
                    firstStatusOverride?.lessonStatus === "EXCHANGED" ||
                    firstStatusOverride?.status === "EXCHANGED"
                      ? formatRelatedLessonDate(firstStatusOverride.relatedDate)
                      : "";

                  const periodDetails = DISPLAY_PERIODS.map((period) => {
                    const subject = getPeriodSubject(cellSubjects, period);
                    const override = overrides.get(period);
                    const lesson = getLessonForCell(lessons, classroomId, date, period);
                    const lessonTimeRange = getLessonTimeRange(subject, lesson);

                    return {
                      period,
                      subjectName: formatSubjectName(subject, override),
                      startTime: lessonTimeRange?.startTime,
                      endTime: lessonTimeRange?.endTime,
                    };
                  });
                  const assignmentDateRange = cellSubjects
                    .map((subject) => formatSubjectDateRange(subject.startAt, subject.endAt))
                    .find((value) => value.trim().length > 0);

                  return (
                    <ScheduleCellButton
                      key={`${classroomId}-${column.value}`}
                      type="button"
                      $status={firstStatusOverride?.status}
                      onClick={() =>
                        onSelectCell({
                          classroomName: classroom.name ?? "이름 없음",
                          classroomType: classroom.type,
                          status: firstStatusOverride?.status,
                          lessonStatus: firstStatusOverride?.lessonStatus,
                          attendanceStatus: firstStatusOverride?.attendanceStatus,
                          assignmentDateRange,
                          relatedDate: firstStatusOverride?.relatedDate,
                          attendedAt: firstStatusOverride?.attendedAt,
                          checkedOutAt: firstStatusOverride?.checkedOutAt,
                          date,
                          dayLabel: column.label,
                          teacherName: getTeacherName(cellSubjects, firstOverride),
                          periods: periodDetails,
                        })
                      }
                    >
                      <TeacherRow>
                        {firstStatusOverride?.status ? (
                          <StatusPill $status={firstStatusOverride.status}>
                            {formatWeeklyScheduleStatusLabel(firstStatusOverride.status)}
                          </StatusPill>
                        ) : null}

                        {hasRegisteredSubject ? (
                          <TeacherName $assigned={hasTeacher}>
                            {getTeacherName(cellSubjects, firstOverride)}
                          </TeacherName>
                        ) : (
                          <TeacherName $assigned={false}>담당 교사 미배정</TeacherName>
                        )}

                        {firstExchangeDate ? (
                          <ExchangeDateText>{firstExchangeDate}</ExchangeDateText>
                        ) : null}
                      </TeacherRow>

                      <PeriodList>
                        {DISPLAY_PERIODS.map((period) => {
                          const subject = getPeriodSubject(cellSubjects, period);
                          const override = overrides.get(period);

                          return (
                            <PeriodItem key={period}>
                              <PeriodBadge>{period}교시</PeriodBadge>
                              <SubjectBlock
                                $period={period}
                                $status={override?.status}
                                $empty={!subject && !override}
                              >
                                <SubjectNameText>
                                  {formatSubjectName(subject, override)}
                                </SubjectNameText>
                              </SubjectBlock>
                            </PeriodItem>
                          );
                        })}
                      </PeriodList>
                    </ScheduleCellButton>
                  );
                })}
              </RowFragment>
            );
          })}
        </ScheduleGrid>
      </TableScroll>
    </TableBlock>
  );
}

type MobileWeeklySchedulePageProps = {
  isAuthenticated: boolean;
  isAuthLoading: boolean;
};

export function MobileWeeklySchedulePage({
  isAuthenticated,
  isAuthLoading,
}: MobileWeeklySchedulePageProps) {
  const router = useRouter();
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [selectedCell, setSelectedCell] = useState<ScheduleCellSelection | null>(null);
  const weekRange = useMemo(() => getWeekRange(anchorDate), [anchorDate]);
  const datePickerRef = useRef<HTMLInputElement | null>(null);

  const classroomsQuery = useQuery({
    queryKey: classroomQueryKeys.list(),
    queryFn: () => getClassrooms({ page: 0, size: 100 }),
    enabled: isAuthenticated,
    retry: false,
  });

  const subjectsQuery = useQuery({
    queryKey: subjectQueryKeys.admin.subjects(),
    queryFn: () => getSubjects(),
    enabled: isAuthenticated,
    retry: false,
  });

  const lessonsQuery = useQuery({
    queryKey: lessonQueryKeys.weekly(weekRange.from, weekRange.to),
    queryFn: () => getLessons({ from: weekRange.from, to: weekRange.to }),
    enabled: isAuthenticated,
    retry: false,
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
  const isBaseLoading =
    isAuthLoading || (isAuthenticated && (classroomsQuery.isLoading || subjectsQuery.isLoading));
  const isBaseError = isAuthenticated && (classroomsQuery.isError || subjectsQuery.isError);

  return (
    <MobileRequestShell backHref="/" title="시간표">
      {!isAuthenticated ? (
        <StatePanel>
          {isAuthLoading ? (
            <>
              <AuthStatusSpinner />
              <StateText>로그인 상태를 확인하는 중입니다.</StateText>
            </>
          ) : (
            <>
              <StateTitle>로그인이 필요한 메뉴입니다.</StateTitle>
              <StateText>교원 계정으로 로그인하면 주간 시간표를 확인할 수 있습니다.</StateText>
              <PrimaryActionButton type="button" onClick={() => router.push("/login")}>
                로그인
              </PrimaryActionButton>
            </>
          )}
        </StatePanel>
      ) : (
        <>
          <NavigatorCard>
            <HeaderTopRow>
              <HeaderCopy>
                <PanelTitle>주간 시간표</PanelTitle>
                <Description>
                  {weekRange.from} ~ {weekRange.to}
                </Description>
              </HeaderCopy>
              <DatePickerWrap>
                <CalendarButton
                  type="button"
                  aria-label="날짜 선택"
                  onClick={() => openDatePicker(datePickerRef.current)}
                >
                  <IconCalendarMonth size={18} stroke={1.8} />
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
            </HeaderTopRow>
            <HeaderBottomRow>
              <WeekNavigator>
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
              </WeekNavigator>
            </HeaderBottomRow>
          </NavigatorCard>

          {isBaseLoading ? (
            <StatePanel>
              <AuthStatusSpinner />
              <StateText>시간표를 불러오는 중입니다.</StateText>
            </StatePanel>
          ) : null}
          {isBaseError ? (
            <StatePanel>
              <StateText role="alert">시간표를 불러오지 못했습니다.</StateText>
            </StatePanel>
          ) : null}
          {!isBaseLoading && !isBaseError && lessonsQuery.isError ? (
            <StatePanel>
              <StateText role="alert">시간표를 불러오지 못했습니다.</StateText>
            </StatePanel>
          ) : null}
          {!isBaseLoading && !isBaseError && !hasClassrooms ? (
            <StatePanel>
              <StateText>주중 또는 주말 분반이 없습니다.</StateText>
            </StatePanel>
          ) : null}

          {!isBaseLoading && !isBaseError && !lessonsQuery.isError && hasClassrooms ? (
            <TableStack>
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
            </TableStack>
          ) : null}
        </>
      )}

      {selectedCell ? (
        <ModalBackdrop onMouseDown={() => setSelectedCell(null)}>
          <ModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="mobile-weekly-schedule-detail-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <ModalHeaderContent>
                <ModalTitleRow>
                  <ModalTitle id="mobile-weekly-schedule-detail-title">
                    {selectedCell.classroomName} {selectedCell.dayLabel}요일 수업
                  </ModalTitle>
                  {selectedCell.lessonStatus ? (
                    <ModalStatusPill $status={selectedCell.lessonStatus}>
                      {formatWeeklyScheduleStatusLabel(selectedCell.lessonStatus)}
                    </ModalStatusPill>
                  ) : null}
                  {selectedCell.status && selectedCell.status !== selectedCell.lessonStatus ? (
                    <ModalStatusPill $status={selectedCell.status}>
                      {formatWeeklyScheduleStatusLabel(selectedCell.status)}
                    </ModalStatusPill>
                  ) : null}
                </ModalTitleRow>
                {selectedCell.assignmentDateRange ? (
                  <ModalDescription>배정 기간 {selectedCell.assignmentDateRange}</ModalDescription>
                ) : null}
                <ModalDescription>
                  {selectedCell.date} · {selectedCell.teacherName}
                </ModalDescription>
                {selectedCell.attendedAt ? (
                  <ModalDescription>
                    출근 시간 {formatTeacherAttendanceTime(selectedCell.attendedAt)}
                  </ModalDescription>
                ) : null}
                {selectedCell.checkedOutAt ? (
                  <ModalDescription>
                    퇴근 시간 {formatTeacherAttendanceTime(selectedCell.checkedOutAt)}
                  </ModalDescription>
                ) : null}
              </ModalHeaderContent>
              <CloseButton type="button" onClick={() => setSelectedCell(null)}>
                닫기
              </CloseButton>
            </ModalHeader>
            <ModalPeriodList>
              {selectedCell.periods.map((period) => (
                <ModalPeriodCard key={period.period}>
                  <ModalPeriodHeading>{period.period}교시</ModalPeriodHeading>
                  <ModalPeriodSubject>{period.subjectName}</ModalPeriodSubject>
                  {period.startTime && period.endTime ? (
                    <ModalPeriodTime>
                      {period.startTime} - {period.endTime}
                    </ModalPeriodTime>
                  ) : null}
                </ModalPeriodCard>
              ))}
            </ModalPeriodList>
          </ModalDialog>
        </ModalBackdrop>
      ) : null}
    </MobileRequestShell>
  );
}
