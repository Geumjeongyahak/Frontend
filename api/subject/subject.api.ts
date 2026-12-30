import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getSubjects,
  getUnassignedSubjects,
  getMyAssignedSubjects,
  createSubject,
  copySubjects,
  getSubjectDetail,
  updateSubject,
  assignSubjectTeacher,
  updateSubjectSchedule,
  assignTeacherToSchedule,
  unassignTeacherSchedule,
  deleteSubject,
} from "@fsd/entities/learning/subject";
