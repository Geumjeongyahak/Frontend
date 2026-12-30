import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getDepartments,
  createDepartment,
  getDepartmentDetail,
  updateDepartment,
  deleteDepartment,
  addDepartmentPermission,
  removeDepartmentPermission,
} from "@fsd/entities/organization/department";
