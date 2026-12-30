const CLASS_ICON_PATHS: Array<{ keyword: string; src: string }> = [
  { keyword: "벚꽃", src: "/class/cherry-blossoms.svg" },
  { keyword: "국화", src: "/class/chrysanthemum.svg" },
  { keyword: "민들레", src: "/class/dandelion.svg" },
  { keyword: "개나리", src: "/class/forsythia.svg" },
  { keyword: "장미", src: "/class/rose.svg" },
  { keyword: "해바라기", src: "/class/sunflower.svg" },
  { keyword: "스마트폰", src: "/class/smart_phone.svg" },
  { keyword: "나무 1", src: "/class/tree_1.svg" },
  { keyword: "나무 2", src: "/class/tree_2.svg" },
  { keyword: "새싹 1", src: "/class/sprout_1.svg" },
  { keyword: "새싹 2", src: "/class/sprout_2.svg" },
  { keyword: "열매 1", src: "/class/fruit_1.svg" },
  { keyword: "열매 2", src: "/class/fruit_2.svg" },
  { keyword: "상현달", src: "/class/first_quarter_moon.svg" },
  { keyword: "하현달", src: "/class/last_quarter_moon.svg" },
  { keyword: "초승달", src: "/class/crescent_moon.svg" },
  { keyword: "씨앗", src: "/class/seed.svg" },
];

const CLASS_TONES: Array<{ keyword: string; background: string; accent: string }> = [
  { keyword: "벚꽃", background: "rgba(234, 170, 185, 0.1)", accent: "#D8879D" },
  { keyword: "국화", background: "rgba(228, 158, 92, 0.1)", accent: "#D3873D" },
  { keyword: "민들레", background: "rgba(221, 218, 194, 0.18)", accent: "#9E995B" },
  { keyword: "개나리", background: "rgba(243, 221, 133, 0.16)", accent: "#C9A51B" },
  { keyword: "장미", background: "rgba(218, 124, 124, 0.1)", accent: "#C35C5C" },
  { keyword: "해바라기", background: "rgba(145, 121, 108, 0.12)", accent: "#8E6A4F" },
];

export function getClassIconSrc(classroomName?: string) {
  const normalized = classroomName?.trim() ?? "";
  return CLASS_ICON_PATHS.find((item) => normalized.includes(item.keyword))?.src ?? null;
}

export function getClassTone(classroomName?: string) {
  const normalized = classroomName?.trim() ?? "";
  return (
    CLASS_TONES.find((item) => normalized.includes(item.keyword)) ?? {
      background: "rgba(136, 205, 90, 0.12)",
      accent: "#88CD5A",
    }
  );
}
