"use client";

import {
  AdminDepartmentsSection as DepartmentManagement,
  type AdminDepartmentsSectionProps,
} from "@fsd/widgets/admin/department-management";
import { getPermissionDescription } from "@/components/admin/permissions/permissionDescription";

export function AdminDepartmentsSection(
  props: Omit<AdminDepartmentsSectionProps, "getPermissionDescription">,
) {
  return <DepartmentManagement {...props} getPermissionDescription={getPermissionDescription} />;
}
