export {
  getDepartments,
  createDepartment,
  getDepartmentDetail,
  updateDepartment,
  deleteDepartment,
  addDepartmentPermission,
  removeDepartmentPermission,
} from "./api/department.api";
export type {
  DepartmentResponseDto,
  PermissionResponseDto,
  DepartmentPermissionRequestDto,
  DepartmentUserSummaryDto,
  DepartmentListResponseDto,
  DepartmentDetailResponseDto,
  DepartmentListItemDto,
  CreateDepartmentRequestDto,
  UpdateDepartmentRequestDto,
  RoleResponseDto,
  DepartmentPathParamsDto,
} from "./api/department.dto";
export { departmentQueryKeys } from "./api/department.queryKeys";
