import type { UpdateSelfRequestDto, UserResponseDto } from "@fsd/entities/organization/user";
import { toBirthDateInputValue } from "@fsd/entities/organization/user";

export type EditableProfileForm = {
  name: string;
  email: string;
  phoneNumber: string;
  birthDate: string;
  password: string;
  confirmPassword: string;
};

export function getDisplayValue(value: string | number | null | undefined, fallback: string) {
  if (value === null || value === undefined || value === "") {
    return fallback;
  }

  return String(value);
}

export function formatRole(role?: string) {
  const roleLabels: Record<string, string> = {
    ADMIN: "관리자",
    MANAGER: "운영진",
    VOLUNTEER: "교원",
    GUEST: "일반 회원",
  };

  return role ? (roleLabels[role] ?? role) : "역할 정보가 없습니다.";
}

export function createEditableForm(user: UserResponseDto | null): EditableProfileForm {
  return {
    name: user?.name ?? "",
    email: user?.email ?? "",
    phoneNumber: user?.phoneNumber ?? "",
    birthDate:
      toBirthDateInputValue(user?.birthDate ?? user?.residentRegistrationNumberPrefix) || "",
    password: "",
    confirmPassword: "",
  };
}

export function buildUpdatePayload(form: EditableProfileForm): UpdateSelfRequestDto {
  const payload: UpdateSelfRequestDto = {
    name: form.name.trim(),
    email: form.email.trim(),
    phoneNumber: form.phoneNumber.trim() || undefined,
    birthDate: form.birthDate,
  };

  if (form.password.length > 0) {
    payload.password = form.password;
  }

  return payload;
}
