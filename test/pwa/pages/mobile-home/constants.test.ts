import { describe, expect, it } from "vitest";
import {
  MOBILE_HOME_CARD_RADIUS,
  MOBILE_HOME_CARD_SHADOW,
  MOBILE_HOME_GRADIENT,
  MOBILE_HOME_PAGE_MAX_WIDTH,
  MOBILE_HOME_SLIDER_KNOB_SIZE,
  MOBILE_HOME_STATUS_CARD_MIN_HEIGHT,
  MOBILE_HOME_TITLE_FONT,
  mobileHomeCardStyle,
  mobileHomeTone,
} from "@fsd/shared/config";
import { MOBILE_HOME_DAYS } from "@fsd/_pages/public/home";

describe("mobile home constants", () => {
  it("keeps the mobile design values used by attendance", () => {
    expect(MOBILE_HOME_PAGE_MAX_WIDTH).toBe("30rem");
    expect(MOBILE_HOME_CARD_RADIUS).toBe("7vw");
    expect(MOBILE_HOME_CARD_SHADOW).toBe("0 0.25rem 1rem rgba(87, 87, 87, 0.08)");
    expect(MOBILE_HOME_GRADIENT).toBe("linear-gradient(135deg, #87C25C 0%, #5FC077 100%)");
    expect(MOBILE_HOME_SLIDER_KNOB_SIZE).toBe("12vw");
    expect(MOBILE_HOME_STATUS_CARD_MIN_HEIGHT).toBe("30lvh");
    expect(MOBILE_HOME_TITLE_FONT).toBe("clamp(1.375rem, 6vw, 2rem)");
    expect(mobileHomeCardStyle).toEqual({
      background: "#FFFFFF",
      borderRadius: MOBILE_HOME_CARD_RADIUS,
      boxShadow: MOBILE_HOME_CARD_SHADOW,
    });
    expect(mobileHomeTone).toMatchObject({
      background: "#F1F1F1",
      text: "#222222",
      strong: "#121212",
      muted: "#7A7A7A",
      dark: "#313131",
      successGradient: MOBILE_HOME_GRADIENT,
      white: "#FFFFFF",
    });
  });

  it("keeps the mobile weekday order", () => {
    expect(MOBILE_HOME_DAYS.map(({ value }) => value)).toEqual([1, 2, 3, 4, 5, 6, 0]);
  });
});
