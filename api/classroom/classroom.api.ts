import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getClassrooms,
  createClassroom,
  getClassroomDetail,
  updateClassroom,
  deleteClassroom,
} from "@fsd/entities/organization/classroom";
