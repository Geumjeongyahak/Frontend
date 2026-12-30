import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getStudents,
  createStudent,
  getStudentDetail,
  updateStudent,
  deleteStudent,
  addStudentToClassroom,
  removeStudentFromClassroom,
} from "@fsd/entities/organization/student";
