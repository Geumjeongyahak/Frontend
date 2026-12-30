import {
  toBirthDateInputValue,
  type PermissionDefinitionDto,
  type UserListItemDto,
  type UserResponseDto,
} from "@fsd/entities/organization/user";
import type { ClassroomListItemDto } from "@fsd/entities/organization/classroom";
import type { DepartmentListItemDto } from "@fsd/entities/organization/department";
import type { UserFormState } from "./userFormTypes";

export function getUserFormStateFromUser(
  user?: UserResponseDto,
  fallback?: UserFormState,
): UserFormState {
  if (!user) {
    return (
      fallback ?? {
        email: "",
        nickname: "",
        password: "",
        confirmPassword: "",
        name: "",
        phoneNumber: "",
        birthDate: "",
        role: "VOLUNTEER",
        departmentId: "",
        classroomId: "",
      }
    );
  }

  return {
    email: user.email ?? fallback?.email ?? "",
    nickname: user.nickname ?? fallback?.nickname ?? "",
    password: "",
    confirmPassword: "",
    name: user.name ?? fallback?.name ?? "",
    phoneNumber: user.phoneNumber ?? fallback?.phoneNumber ?? "",
    birthDate:
      toBirthDateInputValue(user.birthDate ?? user.residentRegistrationNumberPrefix) ||
      fallback?.birthDate ||
      "",
    role: user.role ?? fallback?.role ?? "VOLUNTEER",
    departmentId:
      user.departmentId !== null && user.departmentId !== undefined
        ? String(user.departmentId)
        : typeof user.department?.id === "number"
          ? String(user.department.id)
          : "",
    classroomId:
      typeof user.classroom?.id === "number"
        ? String(user.classroom.id)
        : typeof user.classroomId === "number"
          ? String(user.classroomId)
          : "",
  };
}

export function getDepartmentLabel(item: UserListItemDto, departments: DepartmentListItemDto[]) {
  if (item.department?.name) {
    return item.department.name;
  }

  if (typeof item.departmentId === "number") {
    return (
      departments.find((department) => department.id === item.departmentId)?.name ??
      `부서 ${item.departmentId}`
    );
  }

  return "-";
}

export function getClassroomLabel(
  item: Pick<UserListItemDto, "classroom" | "classroomId" | "classroomName" | "teacherAssignments">,
  classrooms: ClassroomListItemDto[],
) {
  if (item.classroom?.name) {
    return item.classroom.name;
  }

  if (typeof item.classroom?.id === "number") {
    return (
      classrooms.find((classroom) => classroom.id === item.classroom?.id)?.name ??
      `분반 ${item.classroom.id}`
    );
  }

  if (item.classroomName?.trim()) {
    return item.classroomName.trim();
  }

  if (typeof item.classroomId === "number") {
    return (
      classrooms.find((classroom) => classroom.id === item.classroomId)?.name ??
      `분반 ${item.classroomId}`
    );
  }

  const assignmentClassroomNames = Array.from(
    new Set(
      (item.teacherAssignments ?? [])
        .map((assignment) => assignment.classroomName?.trim() ?? "")
        .filter(Boolean),
    ),
  );

  if (assignmentClassroomNames.length > 0) {
    return assignmentClassroomNames.join(", ");
  }

  const assignmentClassroomId = (item.teacherAssignments ?? []).find(
    (assignment) => typeof assignment.classroomId === "number",
  )?.classroomId;

  if (typeof assignmentClassroomId === "number") {
    return (
      classrooms.find((classroom) => classroom.id === assignmentClassroomId)?.name ??
      `분반 ${assignmentClassroomId}`
    );
  }

  return "-";
}

export function getClassroomLabelFromForm(classroomId: string, classrooms: ClassroomListItemDto[]) {
  if (!classroomId) {
    return "분반 없음";
  }

  return (
    classrooms.find((classroom) => String(classroom.id) === classroomId)?.name ??
    `분반 ${classroomId}`
  );
}

export function getPermissionActions(
  permissionOptions: PermissionDefinitionDto[],
  resourceType: string,
) {
  return permissionOptions
    .filter((option) => option.resourceCode === resourceType)
    .map((option) => option.actionCode)
    .filter(
      (value, index, array): value is string => Boolean(value) && array.indexOf(value) === index,
    );
}

export function getPermissionDefinition(
  permissionOptions: PermissionDefinitionDto[],
  resourceType: string,
  actionType: string,
) {
  return permissionOptions.find(
    (option) => option.resourceCode === resourceType && option.actionCode === actionType,
  );
}

export function getDefaultPermissionScope(definition?: PermissionDefinitionDto) {
  const canUseGlobal = definition?.globalAllowed ?? definition?.scope !== "TARGET_ONLY";

  return canUseGlobal ? "GLOBAL" : "TARGET";
}
