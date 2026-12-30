import type { PermissionResponseDto } from "@fsd/entities/organization/department";
import type { PermissionDefinitionDto } from "@fsd/entities/organization/user";

export type DepartmentFormState = {
  name: string;
  description: string;
};

export type PermissionFormState = {
  resourceType: string;
  actionType: string;
  scope: "GLOBAL" | "TARGET";
  target: string;
};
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

export function getPermissionCode(permission: PermissionResponseDto) {
  return permission.permissionCode ?? permission.code ?? permission.name ?? "";
}
