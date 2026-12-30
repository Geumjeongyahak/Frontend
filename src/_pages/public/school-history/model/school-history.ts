import type { SiteHistoryResponseDto } from "@fsd/entities/content/site-content";

type HistoryLink = {
  id: string;
  label: string;
  href: string;
};

type HistoryPhoto = {
  id: string;
  fileId?: string;
  alt: string;
  src: string;
};

export type HistoryItem = {
  id: number;
  title: string;
  historyDate?: string;
  detail?: string;
  links?: HistoryLink[];
  photos?: HistoryPhoto[];
};

export type HistoryFormState = {
  historyDate: string;
  detail: string;
  linkLabel: string;
  linkHref: string;
  photos: HistoryPhoto[];
};

export const sidebarItems = [
  { label: "연혁", href: "/info/history" },
  { label: "부서 정보", href: "/info/departments" },
  { label: "반 정보", href: "/info/classes" },
  { label: "행사 정보", href: "/info/events" },
];

export const emptyForm: HistoryFormState = {
  historyDate: "",
  detail: "",
  linkLabel: "",
  linkHref: "",
  photos: [],
};

export function normalizeHref(href: string) {
  const trimmed = href.trim();
  if (!trimmed) return "";
  if (/^(https?:\/\/|mailto:|tel:|\/|#)/.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function formatHistoryDateLabel(historyDate: string) {
  return historyDate.replaceAll("-", ".");
}

export function getHistorySortTime(item: SiteHistoryResponseDto) {
  const value = item.historyDate ?? item.title ?? "";
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value;
  const time = new Date(normalized).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function mapHistoryItem(item: SiteHistoryResponseDto): HistoryItem | null {
  if (typeof item.id !== "number" || !item.title) return null;
  const primaryLink = item.links?.[0];
  const linkHref = normalizeHref(primaryLink?.href ?? "");
  const historyDate = item.historyDate ?? undefined;

  return {
    id: item.id,
    title: historyDate ? formatHistoryDateLabel(historyDate) : item.title,
    historyDate,
    detail: item.detail || undefined,
    links: linkHref
      ? [
          {
            id: `link-${item.id}`,
            label: primaryLink?.label ?? "",
            href: linkHref,
          },
        ]
      : undefined,
    photos: item.photos?.map((photo, index) => ({
      id: String(photo.id ?? `${item.id}-${index}`),
      alt: photo.alt ?? item.title ?? "연혁 사진",
      src: photo.src ?? "",
    })),
  };
}

export function itemToForm(item: HistoryItem): HistoryFormState {
  return {
    historyDate: item.historyDate ?? "",
    detail: item.detail ?? "",
    linkLabel: item.links?.[0]?.label ?? "",
    linkHref: item.links?.[0]?.href === "#" ? "" : (item.links?.[0]?.href ?? ""),
    photos: item.photos ?? [],
  };
}

export function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
        return;
      }
      reject(new Error("사진 파일을 읽지 못했습니다."));
    });
    reader.addEventListener("error", () =>
      reject(reader.error ?? new Error("사진 파일을 읽지 못했습니다.")),
    );
    reader.readAsDataURL(file);
  });
}
