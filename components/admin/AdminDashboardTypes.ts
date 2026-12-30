export type { UserFormState, PermissionFormState } from "@fsd/widgets/admin/user-management";
import type { ClassroomType } from "@/api/classroom/classroom.dto";

export type AdminMenu =
  | "dashboard"
  | "users"
  | "channels"
  | "posts"
  | "departments"
  | "classrooms"
  | "lessons"
  | "purchases"
  | "teacherApplications"
  | "absenceRequests"
  | "lessonExchange";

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
