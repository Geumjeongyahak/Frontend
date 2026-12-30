import { expect, it } from "vitest";
import manifest from "../app/manifest";
import icon, { contentType, size } from "../app/icon";
import appleIcon, { contentType as appleType, size as appleSize } from "../app/apple-icon";

it("keeps installation labels, colors, launch path and logo", () => {
  expect(manifest()).toEqual({
    name: "금정열린배움터",
    short_name: "금정열린배움터",
    description: "금정열린배움터 업무지원 플랫폼",
    start_url: "/",
    display: "standalone",
    background_color: "#F3F3F3",
    theme_color: "#88CD5A",
    lang: "ko-KR",
    orientation: "portrait",
    icons: [{ src: "/pwa-logo.png", sizes: "972x972", type: "image/png", purpose: "any" }],
  });
});

it("serves both icon entries with the same PNG generator and dimensions", () => {
  expect(appleIcon).toBe(icon);
  expect(size).toEqual({ width: 512, height: 512 });
  expect(appleSize).toEqual(size);
  expect(contentType).toBe("image/png");
  expect(appleType).toBe(contentType);
});
