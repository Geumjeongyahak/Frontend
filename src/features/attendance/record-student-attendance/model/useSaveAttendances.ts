import {
  updateStudentAttendances,
  type UpdateDailyStudentAttendanceItemRequestDto,
} from "@fsd/entities/learning/daily-schedule";

export function saveAttendances(
  dailyScheduleId: number | undefined,
  attendances: UpdateDailyStudentAttendanceItemRequestDto[],
) {
  if (typeof dailyScheduleId !== "number" || !attendances.length) return;
  return updateStudentAttendances({ dailyScheduleId }, { attendances });
}
