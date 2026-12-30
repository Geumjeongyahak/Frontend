import "./setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import MobileLoginPage from "@/pwa/components/MobileLoginPage";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { getAccessToken } from "@fsd/shared/api/http";
import { getGoogleOAuthIntent } from "@fsd/features/auth/auth-by-google";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));

afterEach(() => {
  cleanup();
  navigation.replace.mockReset();
  vi.restoreAllMocks();
});

function fill() {
  fireEvent.change(screen.getByLabelText("이메일"), {
    target: { value: " member@example.invalid " },
  });
  fireEvent.change(screen.getByLabelText("비밀번호"), { target: { value: "synthetic-password" } });
}

it("mobile login keeps its links and submits to the home on success", async () => {
  const requests: unknown[] = [];
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/login", async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json({
        accessToken: "synthetic-access",
        refreshToken: "synthetic-refresh",
      });
    }),
  );
  render(<MobileLoginPage />);
  expect((screen.getByRole("button", { name: "로그인" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("link", { name: "회원가입" }).getAttribute("href")).toBe("/register");
  fill();
  expect(screen.getByRole("link", { name: "비밀번호를 잊으셨나요?" }).getAttribute("href")).toBe(
    "/auth/password-reset?email=member%40example.invalid",
  );
  fireEvent.click(screen.getByRole("button", { name: "로그인" }));
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/", { scroll: true }));
  expect(requests).toEqual([{ email: "member@example.invalid", password: "synthetic-password" }]);
  expect(getAccessToken()).toBe("synthetic-access");
});

it("mobile login retains inputs after rejection", async () => {
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/login", () =>
      HttpResponse.json({ message: "invalid" }, { status: 401 }),
    ),
  );
  render(<MobileLoginPage />);
  fill();
  fireEvent.click(screen.getByRole("button", { name: "로그인" }));
  await screen.findByText("입력하신 정보를 다시 확인해주세요.");
  expect((screen.getByLabelText("비밀번호") as HTMLInputElement).value).toBe("synthetic-password");
  expect(getAccessToken()).toBeNull();
  expect(navigation.replace).not.toHaveBeenCalled();
});

it("mobile Google login records the login intent", () => {
  // jsdom does not implement navigation to the external OAuth endpoint.
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<MobileLoginPage />);
  fireEvent.click(screen.getByRole("button", { name: "Google로 계속하기" }));
  expect(getGoogleOAuthIntent()).toBe("login");
});
