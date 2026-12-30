import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  AdminMainDashboardSection,
  adminMenuDescriptions,
  isAdminMenu,
  navigationItems,
} from "@fsd/_pages/admin/dashboard";

const ready = { isLoading: false, isError: false };
const props = {
  stats: [{ label: "사용자", value: 12 }],
  requestSummaries: [
    {
      label: "구매 대기",
      description: "검토 요청",
      count: 2,
      menu: "purchases" as const,
      onClick: vi.fn(),
    },
  ],
  usersQuery: ready,
  departmentsQuery: ready,
  classroomsQuery: ready,
  pendingPurchasesQuery: ready,
  pendingAbsenceRequestsQuery: ready,
  pendingLessonExchangeRequestsQuery: ready,
  pendingTeacherApplicationsQuery: ready,
  setActiveMenu: vi.fn(),
};

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  vi.clearAllMocks();
});
afterEach(() => {
  flushSync(() => root.unmount());
  container.remove();
});

function render(overrides: Partial<typeof props> = {}) {
  flushSync(() => root.render(<AdminMainDashboardSection {...props} {...overrides} />));
}

function click(label: string) {
  const button = Array.from(container.querySelectorAll("button")).find((item) =>
    item.textContent?.includes(label),
  );
  if (!button) throw new Error("Missing button: " + label);
  flushSync(() => button.click());
}

it("shows operational counts and opens the requested management menu", () => {
  render();
  expect(container.textContent).toContain("사용자12");
  click("구매 대기");
  expect(props.requestSummaries[0].onClick).toHaveBeenCalledOnce();
  expect(props.setActiveMenu).toHaveBeenCalledWith("purchases");
  click("분반 관리");
  expect(props.setActiveMenu).toHaveBeenLastCalledWith("classrooms");
});

it("prioritizes loading over errors while keeping navigation cards available", () => {
  render({
    usersQuery: { isLoading: true, isError: false },
    classroomsQuery: { isLoading: false, isError: true },
  });
  expect(container.textContent).not.toContain("사용자12");
  expect(container.querySelector('[role="alert"]')).toBeNull();
  click("수업 관리");
  expect(props.setActiveMenu).toHaveBeenCalledWith("lessons");
  render({ pendingPurchasesQuery: { isLoading: false, isError: true } });
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "대시보드 데이터를 불러오지 못했습니다.",
  );
});

it("recognizes only available menu keys and supplies their descriptions", () => {
  expect(navigationItems[0]).toEqual({ key: "dashboard", label: "대시보드" });
  for (const item of navigationItems) {
    expect(isAdminMenu(item.key)).toBe(true);
    expect(adminMenuDescriptions[item.key]).toBeTruthy();
  }
  expect(isAdminMenu(null)).toBe(false);
  expect(isAdminMenu("unknown")).toBe(false);
});
