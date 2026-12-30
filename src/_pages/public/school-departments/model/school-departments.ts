import type { SiteContentDepartmentResponseDto } from "@fsd/entities/content/site-content";

export type OrganizationMember = {
  id: number;
  name: string;
  title: string;
  responsibilities: string[];
  isPrincipal?: boolean;
};

export type DepartmentFormState = {
  title: string;
  name: string;
  responsibilities: string;
};

export const sidebarItems = [
  { label: "연혁", href: "/info/history" },
  { label: "부서 정보", href: "/info/departments" },
  { label: "반 정보", href: "/info/classes" },
  { label: "행사 정보", href: "/info/events" },
];

export const emptyDepartmentForm: DepartmentFormState = {
  title: "",
  name: "",
  responsibilities: "",
};

export function toForm(item: OrganizationMember): DepartmentFormState {
  return {
    title: item.title,
    name: item.name,
    responsibilities: item.responsibilities.join("\n"),
  };
}

export function toResponsibilities(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function mapOrganizationMember(
  item: SiteContentDepartmentResponseDto | null | undefined,
  isPrincipal = false,
): OrganizationMember | null {
  if (!item || typeof item.id !== "number" || !item.title) return null;

  return {
    id: item.id,
    title: item.title,
    name: item.name ?? "",
    responsibilities: item.responsibilities ?? [],
    isPrincipal,
  };
}
