import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import ClassBadgeIcon from "@/pwa/pages/mobile-home/components/ClassBadgeIcon";
import { getClassIconSrc, getClassTone } from "@/pwa/pages/mobile-home/utils";

describe("classroom badge appearance", () => {
  it("matches trimmed names by keyword order", () => {
    expect(getClassIconSrc("  장미 벚꽃반  ")).toBe("/class/cherry-blossoms.svg");
    expect(getClassTone("  장미 벚꽃반  ")).toEqual({
      keyword: "벚꽃",
      background: "rgba(234, 170, 185, 0.1)",
      accent: "#D8879D",
    });
    expect(getClassIconSrc("나무 2반")).toBe("/class/tree_2.svg");
  });

  it("uses the default tone and no icon for missing or unknown names", () => {
    for (const name of [undefined, "", "  미정 반  "]) {
      expect(getClassIconSrc(name)).toBeNull();
      expect(getClassTone(name)).toEqual({
        background: "rgba(136, 205, 90, 0.12)",
        accent: "#88CD5A",
      });
    }
  });

  it("renders a decorative image or a decorative fallback with the requested size", () => {
    const { container, rerender } = render(<ClassBadgeIcon classroomName="장미반" size="2rem" />);
    const image = container.querySelector("img");
    expect(image?.getAttribute("src")).toBe("/class/rose.svg");
    expect(image?.getAttribute("aria-hidden")).toBe("true");
    expect(image?.getAttribute("alt")).toBe("");
    rerender(<ClassBadgeIcon classroomName="미정" size="2rem" />);
    const fallback = container.querySelector("span");
    expect(fallback?.getAttribute("aria-hidden")).toBe("true");
    expect(fallback && getComputedStyle(fallback).width).toBe("2rem");
    expect(fallback && getComputedStyle(fallback).backgroundColor).toBe("rgb(136, 205, 90)");
  });
});
