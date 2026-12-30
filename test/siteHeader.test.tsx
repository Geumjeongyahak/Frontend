import "./setup";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppSiteHeader as Header } from "@fsd/_app/navigation";
import type { AuthSessionStatus } from "@fsd/entities/organization/user";

const mocks = vi.hoisted(() => ({
  pathname: "/info/history",
  replace: vi.fn(),
  signOut: vi.fn(async () => {}),
  session: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  useAuthSession: mocks.session,
}));

function session(status: AuthSessionStatus) {
  mocks.session.mockReturnValue({ status, signOut: mocks.signOut });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname = "/info/history";
  session("unauthenticated");
});
afterEach(cleanup);

it("shows public links and redirects registration links based on session", () => {
  const header = render(<Header />);
  expect(screen.getByRole("link", { name: "로그인" }).getAttribute("href")).toBe("/login");
  expect(screen.getByRole("link", { name: "교사 신청" }).getAttribute("href")).toBe("/login");
  expect(screen.getByText("신규 등록").closest("a")?.getAttribute("href")).toBe("/login");
  expect(screen.getByText("연혁").closest("a")?.getAttribute("href")).toBe("/info/history");
  fireEvent.focus(screen.getByRole("link", { name: "기관 정보" }));
  fireEvent.mouseLeave(header.container.firstElementChild!);

  session("authenticated");
  header.rerender(<Header />);
  expect(screen.getByRole("link", { name: "교사 신청" }).getAttribute("href")).toBe("/apply");
  expect(screen.getByText("신규 등록").closest("a")?.getAttribute("href")).toBe("/apply");
  expect(screen.getByRole("link", { name: "마이페이지" }).getAttribute("href")).toBe("/mypage");
});

it("hides the header on admin routes and leaves the verification route in responsive CSS", () => {
  mocks.pathname = "/admin/dashboard";
  const header = render(<Header />);
  expect(header.container.querySelector("header")).toBeNull();
  mocks.pathname = "/auth/email-verification";
  header.rerender(<Header />);
  const container = header.container.firstElementChild as HTMLElement;
  expect(container.querySelector("header")).not.toBeNull();
  expect(container.getAttribute("class")).toBeTruthy();
  mocks.pathname = "/auth/password-reset";
  header.rerender(<Header />);
  expect(header.container.querySelector("header")).not.toBeNull();
});

it("waits for sign-out before replacing the route", async () => {
  let finish: (() => void) | undefined;
  mocks.signOut.mockReturnValueOnce(
    new Promise<void>((resolve) => {
      finish = resolve;
    }),
  );
  session("authenticated");
  render(<Header />);
  fireEvent.click(screen.getByRole("button", { name: "로그아웃" }));
  expect(mocks.replace).not.toHaveBeenCalled();
  await act(async () => finish?.());
  expect(mocks.replace).toHaveBeenCalledExactlyOnceWith("/");
});

it("shows a placeholder during session loading", () => {
  session("loading");
  render(<Header />);
  expect(screen.queryByRole("link", { name: "로그인" })).toBeNull();
  expect(screen.queryByRole("button", { name: "로그아웃" })).toBeNull();
});
