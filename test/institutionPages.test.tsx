// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { SchoolHistoryPage } from "@fsd/_pages/public/school-history";
import { SchoolClassesPage } from "@fsd/_pages/public/school-classes";
import { SchoolDepartmentsPage } from "@fsd/_pages/public/school-departments";

const api = vi.hoisted(() => ({
  history: vi.fn().mockResolvedValue({ history: [] }),
  classes: vi.fn().mockResolvedValue({ weekday: [], weekendMorning: [], weekendAfternoon: [] }),
  departments: vi.fn().mockResolvedValue({ principal: null, departments: [] }),
}));

vi.mock("@fsd/entities/content/site-content", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/content/site-content")>()),
  getHistories: api.history,
  getClassInfos: api.classes,
  getDepartmentInfos: api.departments,
}));

let client: QueryClient;
afterEach(() => {
  cleanup();
  client.clear();
  vi.clearAllMocks();
});

it.each([
  { Page: SchoolHistoryPage, label: "연혁", field: "날짜", href: "/info/history" },
  { Page: SchoolClassesPage, label: "반 정보", field: "반 이름", href: "/info/classes" },
  { Page: SchoolDepartmentsPage, label: "부서 정보", field: "조직명", href: "/info/departments" },
])("$label 공개 조회와 관리자 편집 취소", async ({ Page, label, field, href }) => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <Page isAdmin={false} />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.getByRole("link", { name: label, current: "page" }).getAttribute("href")).toBe(
    href,
  );
  expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  view.rerender(
    <QueryClientProvider client={client}>
      <Page isAdmin />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "수정" }));
  fireEvent.click(screen.getByRole("button", { name: "추가" }));
  const dialog = screen.getByRole("dialog");
  expect(dialog.querySelector(`[id]`)).toBeTruthy();
  expect(screen.getByLabelText(field)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "수정 완료" }));
  expect(screen.getByRole("button", { name: "수정" })).toBeTruthy();
});
