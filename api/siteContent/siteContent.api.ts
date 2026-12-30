import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getHistories,
  createHistory,
  updateHistory,
  deleteHistory,
  getDepartmentInfos,
  createDepartmentInfo,
  updateDepartmentInfo,
  deleteDepartmentInfo,
  getClassInfos,
  createClassInfo,
  updateClassInfo,
  deleteClassInfo,
} from "@fsd/entities/content/site-content";
