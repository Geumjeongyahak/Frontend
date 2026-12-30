import { configureAuth } from "@fsd/_app/bootstrap";

configureAuth();

export {
  getUsers,
  createUser,
  getUserDetail,
  updateUser,
  assignUserClassroom,
  releaseUserClassroom,
  releaseUserDepartment,
  deleteUser,
  getCurrentUser,
  updateCurrentUser,
  getUserPermissions,
  addUserPermission,
  removeUserPermission,
  getAssignablePermissions,
  getTeacherContacts,
} from "@fsd/entities/organization/user";
