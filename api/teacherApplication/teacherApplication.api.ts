import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  createTeacherApplication,
  getMyTeacherApplication,
  getAvailableTeacherSchedules,
  updateTeacherApplication,
  cancelTeacherApplication,
  getTeacherApplications,
  getTeacherApplication,
  approveTeacherApplication,
  rejectTeacherApplication,
} from "@fsd/entities/organization/teacher-application";
