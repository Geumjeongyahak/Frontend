import type { SiteContentClassResponseDto } from "@fsd/entities/content/site-content";

export type ClassGroupId = "weekday" | "weekendMorning" | "weekendAfternoon";

export type ClassItem = {
  id: number;
  groupId: ClassGroupId;
  name: string;
  description: string;
};

export type ClassGroup = {
  id: ClassGroupId;
  label: string;
  times: string[];
};

export type ClassFormState = {
  groupId: ClassGroupId;
  name: string;
  description: string;
};

export const sidebarItems = [
  { label: "연혁", href: "/info/history" },
  { label: "부서 정보", href: "/info/departments" },
  { label: "반 정보", href: "/info/classes" },
  { label: "행사 정보", href: "/info/events" },
];

export const classGroups: ClassGroup[] = [
  {
    id: "weekday",
    label: "주중반",
    times: ["1교시     19:20 - 20:00", "2교시     20:10 - 20:50", "3교시     21:00 - 21:30"],
  },
  {
    id: "weekendMorning",
    label: "주말 오전반",
    times: ["1교시     9:10 - 9:50", "2교시     10:00 - 10:40", "3교시     10:50 - 11:30"],
  },
  {
    id: "weekendAfternoon",
    label: "주말 오후반",
    times: ["1교시     11:30 - 13:00"],
  },
];

export const emptyForm: ClassFormState = {
  groupId: "weekday",
  name: "",
  description: "",
};

export function toForm(item: ClassItem): ClassFormState {
  return {
    groupId: item.groupId,
    name: item.name,
    description: item.description,
  };
}

export function toDescriptionItems(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function mapClassItems(
  groupId: ClassGroupId,
  items: SiteContentClassResponseDto[] | undefined,
) {
  return (
    items
      ?.map((item) => {
        if (typeof item.id !== "number" || !item.name) return null;

        return {
          id: item.id,
          groupId,
          name: item.name,
          description: item.description?.join("\n") ?? "",
        };
      })
      .filter((item): item is ClassItem => item !== null) ?? []
  );
}
