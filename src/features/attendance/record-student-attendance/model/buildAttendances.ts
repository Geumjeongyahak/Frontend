import {
  getDailyStudentAttendanceStatusOrDefault,
  type DailyStudentAttendanceStatus,
  type UpdateDailyStudentAttendanceItemRequestDto,
} from "@fsd/entities/learning/daily-schedule";

export function buildAttendances(
  entries:
    | readonly { studentId?: number; status?: DailyStudentAttendanceStatus | null }[]
    | undefined,
  editedStatuses?: readonly DailyStudentAttendanceStatus[],
): UpdateDailyStudentAttendanceItemRequestDto[] {
  return (entries ?? []).flatMap((entry, index) => {
    if (typeof entry.studentId !== "number") return [];

    const status = index < (editedStatuses?.length ?? 0) ? editedStatuses![index] : entry.status;

    return [
      { studentId: entry.studentId, status: getDailyStudentAttendanceStatusOrDefault(status) },
    ];
  });
}
