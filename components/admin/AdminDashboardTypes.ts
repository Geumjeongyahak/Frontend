export type { UserFormState, PermissionFormState } from "@fsd/widgets/admin/user-management";
import type { ClassroomType } from "@/api/classroom/classroom.dto";

export type { AdminMenu } from "@fsd/_pages/admin/dashboard";

export type DepartmentFormState = {
  name: string;
  description: string;
};

export type ClassroomFormState = {
  name: string;
  type: ClassroomType;
  description: string;
};

export type StudentCreateFormState = {
  name: string;
  phoneNumber: string;
  description: string;
};
