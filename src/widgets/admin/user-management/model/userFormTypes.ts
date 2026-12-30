import type { UserRole } from "@fsd/entities/organization/user";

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

export type PermissionFormState = {
  resourceType: string;
  actionType: string;
  scope: "GLOBAL" | "TARGET";
  target: string;
};
