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

    const status =
      editedStatuses && index < editedStatuses.length
        ? editedStatuses[index]
        : getDailyStudentAttendanceStatusOrDefault(entry.status);

    return [{ studentId: entry.studentId, status }];
  });
}
