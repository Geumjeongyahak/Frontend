import type { ScheduleCellSelection } from "../model/scheduleCellSelection";
import {
  formatTeacherAttendanceTime,
  formatWeeklyScheduleStatusLabel,
} from "@fsd/widgets/learning/weekly-schedule";
import {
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
} from "./weeklySchedule.styles";
export function ScheduleDetailDialog({
  cell,
  onClose,
}: {
  cell: ScheduleCellSelection;
  onClose: () => void;
}) {
  return (
    <ModalBackdrop onMouseDown={() => onClose()}>
      <ModalDialog
        role="dialog"
        aria-modal="true"
        aria-labelledby="weekly-schedule-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <ModalHeader>
          <ModalHeaderContent>
            <ModalTitleRow>
              <ModalTitle id="weekly-schedule-detail-title">
                {cell.classroomName} {cell.dayLabel}요일 수업
              </ModalTitle>
              {cell.lessonStatus ? (
                <ModalStatusPill $status={cell.lessonStatus}>
                  {formatWeeklyScheduleStatusLabel(cell.lessonStatus)}
                </ModalStatusPill>
              ) : null}
              {cell.status && cell.status !== cell.lessonStatus ? (
                <ModalStatusPill $status={cell.status}>
                  {formatWeeklyScheduleStatusLabel(cell.status)}
                </ModalStatusPill>
              ) : null}
            </ModalTitleRow>
            {cell.assignmentDateRange ? (
              <ModalDescription>배정 기간 {cell.assignmentDateRange}</ModalDescription>
            ) : null}
            <ModalDescription>
              {cell.date} · {cell.teacherName}
            </ModalDescription>
            {cell.attendedAt ? (
              <ModalDescription>
                출근 시간 {formatTeacherAttendanceTime(cell.attendedAt)}
              </ModalDescription>
            ) : null}
            {cell.checkedOutAt ? (
              <ModalDescription>
                퇴근 시간 {formatTeacherAttendanceTime(cell.checkedOutAt)}
              </ModalDescription>
            ) : null}
          </ModalHeaderContent>
          <CloseButton type="button" onClick={() => onClose()}>
            닫기
          </CloseButton>
        </ModalHeader>
        <ModalPeriodList>
          {cell.periods.map((period) => (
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
  );
}
