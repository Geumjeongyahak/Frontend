import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ArchiveLayout from "@/app/staff/archive/layout";
import ClassLayout from "@/app/staff/class-management/layout";
import StaffSidebar from "@/components/staff/common/StaffSidebar";

const session = vi.hoisted(() => ({
  pathname: "/staff/class-management/weekly-schedule",
  status: "authenticated",
  role: "TEACHER",
}));

vi.mock("next/navigation", () => ({ usePathname: () => session.pathname }));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: session.status, user: { role: session.role } }),
}));

afterEach(() => {
  cleanup();
  session.pathname = "/staff/class-management/weekly-schedule";
  session.status = "authenticated";
  session.role = "TEACHER";
});

it("tracks class and archive routes and resets accordion overrides on navigation", () => {
  const view = render(<ClassLayout>수업 화면</ClassLayout>);
  expect(screen.getByRole("link", { name: "시간표" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("button", { name: "수업 관리" }).getAttribute("aria-expanded")).toBe(
    "true",
  );
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "자료실" }));
  expect(screen.getByRole("button", { name: "자료실" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("link", { name: "교칙" }).getAttribute("href")).toBe(
    "/staff/archive/school-rules",
  );

  session.pathname = "/staff/archive/school-rules/detail";
  view.rerender(<ArchiveLayout>자료실 화면</ArchiveLayout>);
  expect(screen.getByText("자료실 화면")).toBeTruthy();
  expect(screen.getByRole("link", { name: "교칙" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("button", { name: "자료실" }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("button", { name: "수업 관리" }).getAttribute("aria-expanded")).toBe(
    "false",
  );
  expect(screen.getByRole("link", { name: "시간표" }).getAttribute("aria-current")).toBeNull();
});

it("shows the admin section only for an authenticated administrator in expanded mode", () => {
  session.role = "MANAGER";
  session.status = "loading";
  const view = render(<StaffSidebar mode="expanded" />);
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
  expect(screen.queryByRole("button", { name: "수업 관리" })).toBeNull();
  session.status = "authenticated";
  view.rerender(<StaffSidebar mode="expanded" />);
  expect(screen.getByRole("link", { name: "대시보드" }).getAttribute("href")).toBe("/admin");
  session.role = "TEACHER";
  view.rerender(<StaffSidebar mode="expanded" />);
  expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull();
});
