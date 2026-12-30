import {
  getClassroomId,
  formatClassroomTypeLabel,
  type ClassroomListItemDto,
} from "@fsd/entities/organization/classroom";
import type { getLessons } from "@fsd/entities/learning/lesson";
import {
  formatSubjectDateRange,
  getPeriodSubject,
  getSubjectsForCell,
  type SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";
import {
  DISPLAY_PERIODS,
  WEEKDAY_COLUMNS,
  WEEKEND_COLUMNS,
  buildScheduleOverrides,
  formatWeeklyScheduleStatusLabel,
  formatRelatedLessonDate,
  getDateForColumn,
  getTeacherName,
  hasAssignedTeacher,
  formatSubjectName,
  formatHeaderDate,
  getLessonTimeRange,
  getLessonForCell,
} from "@fsd/widgets/learning/weekly-schedule";
import type { ScheduleCellSelection } from "../model/scheduleCellSelection";
import {
  TableBlock,
  ScheduleTitle,
  TableScroll,
  ScheduleGrid,
  RowFragment,
  HeaderCell,
  HeaderDay,
  HeaderDate,
  ClassroomCell,
  ClassroomName,
  ClassroomType,
  ScheduleCellButton,
  TeacherRow,
  StatusPill,
  TeacherName,
  EmptyText,
  PeriodList,
  ExchangeDateText,
  PeriodItem,
  PeriodBadge,
  SubjectBlock,
  SubjectNameText,
} from "./weeklySchedule.styles";
type ScheduleTableProps = {
  title: string;
  classrooms: ClassroomListItemDto[];
  subjects: SubjectDetailResponseDto[];
  columns: typeof WEEKDAY_COLUMNS | typeof WEEKEND_COLUMNS;
  weekStartDate: string;
  lessons: Awaited<ReturnType<typeof getLessons>>;
  onSelectCell: (selection: ScheduleCellSelection) => void;
};

export function ScheduleTable({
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
      <ScheduleTitle>{title}</ScheduleTitle>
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
                  <ClassroomType>{formatClassroomTypeLabel(classroom.type)}</ClassroomType>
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
                  const firstExchangeDate =
                    firstStatusOverride?.lessonStatus === "EXCHANGED" ||
                    firstStatusOverride?.status === "EXCHANGED"
                      ? formatRelatedLessonDate(firstStatusOverride.relatedDate)
                      : "";
                  // 과목 기간이 바뀌어도 그날 수업 기록이 있으면 그 교사·과목으로 그린다
                  const hasRegisteredSubject = cellSubjects.length > 0 || overrides.size > 0;
                  const hasTeacher = hasAssignedTeacher(cellSubjects, firstOverride);
                  const teacherName = getTeacherName(cellSubjects, firstOverride);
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
                          teacherName,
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
                          <EmptyText>담당 교사 미배정</EmptyText>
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
