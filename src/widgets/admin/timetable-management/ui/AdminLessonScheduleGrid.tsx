"use client";

import {
  getClassroomId,
  formatClassroomTypeLabel,
  type ClassroomListItemDto,
} from "@fsd/entities/organization/classroom";
import {
  formatSubjectTeacherName,
  getPeriodSubject,
  getSubjectsForCell,
  type SubjectDetailResponseDto,
  type SubjectDayOfWeek,
} from "@fsd/entities/learning/subject";
import {
  DISPLAY_PERIODS,
  DEFAULT_PERIOD_COLORS,
  type PeriodNumber,
  type PeriodColorMap,
  type ScheduleCellSelection,
  type MonthRange,
} from "../model/lessonSchedulePresentation";
import {
  TableBlock,
  ScheduleTitle,
  TableScroll,
  ScheduleGrid,
  HeaderCell,
  RowFragment,
  ClassroomCell,
  ClassroomName,
  ClassroomType,
  ScheduleCellButton,
  TeacherName,
  EmptyText,
  PeriodList,
  PeriodItem,
  PeriodBadge,
  SubjectName,
  SubjectNameText,
} from "./AdminLessonScheduleStyles";

function getTeacherName(subjects: SubjectDetailResponseDto[]) {
  const teacherName = subjects.find((subject) => subject.teacherName?.trim())?.teacherName;
  return teacherName ? formatSubjectTeacherName(teacherName) : "담당 교사 미배정";
}

function hasAssignedTeacher(subjects: SubjectDetailResponseDto[]) {
  return subjects.some((subject) => subject.teacherName?.trim());
}

function formatSubjectName(subject?: SubjectDetailResponseDto) {
  return subject?.name?.trim() || "미등록";
}

function getPeriodColor(periodColors: PeriodColorMap, period: number) {
  return periodColors[period as PeriodNumber] ?? DEFAULT_PERIOD_COLORS[1];
}

type ScheduleTableProps = {
  title: string;
  classrooms: ClassroomListItemDto[];
  subjects: SubjectDetailResponseDto[];
  columns: readonly {
    value: SubjectDayOfWeek;
    label: string;
  }[];
  monthRange: MonthRange;
  periodColors: PeriodColorMap;
  onSelectCell: (selection: ScheduleCellSelection) => void;
};

export function ScheduleTable({
  title,
  classrooms,
  subjects,
  columns,
  monthRange,
  periodColors,
  onSelectCell,
}: ScheduleTableProps) {
  return (
    <TableBlock>
      <ScheduleTitle>{title}</ScheduleTitle>
      <TableScroll>
        <ScheduleGrid $columns={columns.length + 1}>
          <HeaderCell aria-label="분반" />
          {columns.map((column) => (
            <HeaderCell key={column.value}>{column.label}</HeaderCell>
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
                  const cellSubjects = getSubjectsForCell(
                    subjects,
                    classroomId,
                    column.value,
                    monthRange.from,
                    monthRange.to,
                  );
                  const hasRegisteredSubject = cellSubjects.length > 0;
                  const hasTeacher = hasAssignedTeacher(cellSubjects);

                  return (
                    <ScheduleCellButton
                      key={`${classroomId}-${column.value}`}
                      type="button"
                      onClick={() =>
                        onSelectCell({
                          classroom,
                          dayOfWeek: column.value,
                          dayLabel: column.label,
                        })
                      }
                    >
                      {hasRegisteredSubject ? (
                        <TeacherName $assigned={hasTeacher}>
                          {getTeacherName(cellSubjects)}
                        </TeacherName>
                      ) : (
                        <EmptyText>등록된 수업 없음</EmptyText>
                      )}
                      <PeriodList>
                        {DISPLAY_PERIODS.map((period) => {
                          const subject = getPeriodSubject(cellSubjects, period);

                          return (
                            <PeriodItem key={period}>
                              <PeriodBadge>{period}교시</PeriodBadge>
                              <SubjectName
                                $backgroundColor={
                                  subject ? getPeriodColor(periodColors, period) : "#f1f3f2"
                                }
                                $empty={!subject}
                                $period={period}
                              >
                                <SubjectNameText title={subject?.name}>
                                  {formatSubjectName(subject)}
                                </SubjectNameText>
                              </SubjectName>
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
