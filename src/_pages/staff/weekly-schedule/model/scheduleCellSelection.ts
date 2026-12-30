import type { ClassroomType } from "@fsd/entities/organization/classroom";
import type {
  WeeklyScheduleAttendanceStatus,
  WeeklyScheduleLessonStatus,
  WeeklyScheduleOverride,
} from "@fsd/widgets/learning/weekly-schedule";

export type ScheduleCellSelection = {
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
