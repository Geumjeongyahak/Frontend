import type { MobileHomeDay } from "@/pwa/pages/mobile-home/types";

export {
  MOBILE_HOME_PAGE_MAX_WIDTH,
  MOBILE_HOME_INLINE_SPACE,
  MOBILE_HOME_SURFACE,
  MOBILE_HOME_CARD_SHADOW,
  MOBILE_HOME_GRADIENT,
  MOBILE_HOME_MUTED,
  MOBILE_HOME_TEXT_STRONG,
  MOBILE_HOME_DARK,
  MOBILE_HOME_DAY_SIZE,
  MOBILE_HOME_SLIDER_KNOB_SIZE,
  MOBILE_HOME_STATUS_CARD_MIN_HEIGHT,
  MOBILE_HOME_SCHEDULE_CARD_MIN_HEIGHT,
  MOBILE_HOME_ICON_BUTTON_SIZE,
  MOBILE_HOME_CARD_RADIUS,
  MOBILE_HOME_TITLE_FONT,
  MOBILE_HOME_SECTION_TITLE_FONT,
  MOBILE_HOME_BODY_FONT,
  mobileHomeCardStyle,
  mobileHomeTone,
} from "@fsd/shared/config";

export const MOBILE_HOME_DAYS: MobileHomeDay[] = [
  { value: 1, label: "월" },
  { value: 2, label: "화" },
  { value: 3, label: "수" },
  { value: 4, label: "목" },
  { value: 5, label: "금" },
  { value: 6, label: "토" },
  { value: 0, label: "일" },
];
