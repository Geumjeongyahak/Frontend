import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AccessDeniedRoute from "@/app/admin/access-denied/page";
import AdminLoginRoute from "@/app/admin/login/page";

const redirect = vi.hoisted(() =>
  vi.fn((href: string) => {
    throw new Error("redirect: " + href);
  }),
);
vi.mock("next/navigation", () => ({ redirect }));
afterEach(cleanup);

it("explains access denial and links back to the public home", () => {
  render(<AccessDeniedRoute />);
  const main = screen.getByRole("main");
  expect(
    within(main).getByRole("heading", { level: 1, name: "관리자 페이지 접근 권한이 없습니다." }),
  ).toBeTruthy();
  expect(within(main).getByText("관리자 또는 운영 담당자 계정으로 로그인해 주세요.")).toBeTruthy();
  expect(within(main).getByRole("link", { name: "홈으로 돌아가기" }).getAttribute("href")).toBe(
    "/",
  );
});

it("redirects the legacy admin login route to login with the admin return path", () => {
  expect(() => AdminLoginRoute()).toThrow("redirect: /login?returnTo=/admin");
  expect(redirect).toHaveBeenCalledWith("/login?returnTo=/admin");
});
