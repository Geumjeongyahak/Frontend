// @vitest-environment node
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ServerStyleSheet } from "styled-components";
import { expect, it } from "vitest";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import {
  DataState as SharedDataState,
  SmallButton as SharedSmallButton,
} from "@fsd/shared/ui/admin-controls";
import { LoadingSpinner as SharedLoadingSpinner } from "@fsd/shared/ui/loading-spinner";
import {
  DataState,
  SmallButton,
  TablePaddingRows,
  TextInput,
} from "@/components/admin/AdminDashboardSectionParts";

const state = {
  isLoading: false,
  isError: false,
  isEmpty: false,
  loadingLabel: "loading",
  errorLabel: "error",
  emptyLabel: "empty",
  children: "content",
};

it("preserves state priority, labels and content in server markup", () => {
  const render = (overrides: Partial<typeof state>) =>
    renderToStaticMarkup(createElement(DataState, { ...state, ...overrides }));
  expect(render({ isLoading: true, isError: true, isEmpty: true })).toContain(
    'aria-label="loading"',
  );
  expect(render({ isError: true, isEmpty: true })).toContain('role="alert"');
  expect(render({ isEmpty: true })).toContain("empty");
  expect(render({})).toBe("content");
  expect(renderToStaticMarkup(createElement(LoadingSpinner))).toContain('aria-label="로딩 중"');
});

it("preserves padding rows and native control props", () => {
  const rows = renderToStaticMarkup(
    createElement(
      "table",
      null,
      createElement(
        "tbody",
        null,
        createElement(TablePaddingRows, {
          columnCount: 2,
          visibleRowCount: 1,
          padTo: 3,
        }),
      ),
    ),
  );
  expect(rows.match(/data-empty-row="true"/g)).toHaveLength(2);
  expect(rows.match(/<td>/g)).toHaveLength(4);
  expect(rows).toContain('aria-hidden="true"');
  expect(
    renderToStaticMarkup(createElement(TextInput, { name: "date", disabled: true })),
  ).toContain('name="date"');
  expect(renderToStaticMarkup(createElement(SmallButton, { disabled: true }, "save"))).toContain(
    "disabled",
  );
});

it("retains styled input focus and responsive state CSS on the server", () => {
  const sheet = new ServerStyleSheet();
  try {
    renderToStaticMarkup(
      sheet.collectStyles(createElement(DataState, { ...state, isError: true, compact: true })),
    );
    renderToStaticMarkup(sheet.collectStyles(createElement(TextInput)));
    const css = sheet.getStyleTags();
    expect(css).toContain("min-height:5.5rem");
    expect(css).toContain(":focus");
    expect(css).toContain("border-color:#88CD5A");
  } finally {
    sheet.seal();
  }
});

it("keeps legacy and shared exports identical", () => {
  expect(DataState).toBe(SharedDataState);
  expect(SmallButton).toBe(SharedSmallButton);
  expect(LoadingSpinner).toBe(SharedLoadingSpinner);
});
