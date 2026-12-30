// @vitest-environment node
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import styled, { ServerStyleSheet } from "styled-components";
import { expect, it } from "vitest";
import * as legacyTokens from "@/styles/tokens";
import { colors, layout, radii, spacing, typography } from "@fsd/shared/config";

it("preserves shared design values during styled-components server rendering", () => {
  expect(legacyTokens.colors).toBe(colors);
  expect(legacyTokens.layout).toBe(layout);
  expect(legacyTokens.radii).toBe(radii);
  expect(legacyTokens.spacing).toBe(spacing);
  expect(legacyTokens.typography).toBe(typography);
  expect([
    colors.point,
    spacing.space16,
    radii.radius12,
    typography.lineHeight150,
    layout.breakpointMobile,
  ]).toEqual(["#88CD5A", "1rem", "12px", 1.5, "48rem"]);
  const Box = styled.div`
    color: ${colors.point};
    padding: ${spacing.space16};
    border-radius: ${radii.radius12};
    font-family: ${typography.fontFamily};
    @media (max-width: ${layout.breakpointMobile}) {
      display: block;
    }
  `;
  const sheet = new ServerStyleSheet();
  try {
    const html = renderToString(sheet.collectStyles(createElement(Box, null, "schedule")));
    const css = sheet.getStyleTags();
    expect(html).toContain("schedule");
    expect(css.toLowerCase()).toContain("#88cd5a");
    expect(css).toContain("padding:1rem");
    expect(css).toContain("border-radius:12px");
    expect(css).toContain("max-width: 48rem");
    expect(css).toContain("Pretendard");
  } finally {
    sheet.seal();
  }
});
