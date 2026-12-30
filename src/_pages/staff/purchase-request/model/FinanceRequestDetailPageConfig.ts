import { type AuthSessionStatus, type UserResponseDto } from "@fsd/entities/organization/user";

export type FinanceRequestDetailPageProps = {
  requestId: number;
  authStatus: AuthSessionStatus;
  user: Pick<UserResponseDto, "id" | "role"> | null;
};

export function autoResizeTextarea(element: HTMLTextAreaElement | null) {
  if (!element) return;

  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}
