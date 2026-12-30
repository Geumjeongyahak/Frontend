import type { ClassroomType } from "@/api/classroom/classroom.dto";
import type { UserRole } from "@/api/user/user.dto";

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

export type UserFormState = {
  email: string;
  nickname: string;
  password: string;
  confirmPassword: string;
  name: string;
  phoneNumber: string;
  birthDate: string;
  role: UserRole;
  departmentId: string;
  classroomId: string;
};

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

export type PermissionFormState = {
  resourceType: string;
  actionType: string;
  scope: "GLOBAL" | "TARGET";
  target: string;
};
