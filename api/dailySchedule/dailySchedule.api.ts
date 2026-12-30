import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getDailySchedules,
  getDailySchedule,
  getDailyScheduleDetail,
  getDailyScheduleDetailIfExists,
  getVolunteerHours,
  getJournalSheetLink,
  getStudentAttendanceSheet,
  createJournal,
  updateJournal,
  deleteJournal,
  updateStatus,
  updateTeacherAttendance,
  checkOutTeacherAttendance,
  correctTeacherAttendance,
  updateStudentAttendances,
} from "@fsd/entities/learning/daily-schedule";
