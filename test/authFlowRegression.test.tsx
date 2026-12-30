import "./setup";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getGoogleOAuthIntent, setGoogleOAuthIntent } from "@fsd/features/auth/auth-by-google";
import { getAccessToken, setTokens } from "@fsd/shared/api/http";
import { EmailVerificationPage as EmailVerificationForm } from "@fsd/_pages/auth/email-verification";
import { GoogleCallbackPage } from "@fsd/_pages/auth/google-callback";
import MyPage from "@fsd/_app/routes/account-my-page";
import { PasswordResetPage as PasswordResetForm } from "@fsd/_pages/auth/password-reset";
import { PasswordResetRequestPage as PasswordResetRequestForm } from "@fsd/_pages/auth/password-reset";
import {
  getPendingEmailVerificationEmail,
  setPendingEmailVerificationEmail,
} from "@fsd/features/auth/auth-by-email";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refreshSession: vi.fn(),
  signOut: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  user: {
    name: "합성 회원",
    email: "member@example.invalid",
    phoneNumber: "",
    birthDate: "1990-01-02",
    role: "VOLUNTEER",
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => mocks }));
vi.mock("@fsd/_app/session", () => ({
  useAuthSession: () => ({
    status: "authenticated",
    user: mocks.user,
    refreshSession: mocks.refreshSession,
    signOut: mocks.signOut,
  }),
}));
vi.mock("react-toastify", () => ({ toast: { success: mocks.success, error: mocks.error } }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.refreshSession.mockResolvedValue(undefined);
  mocks.signOut.mockResolvedValue(undefined);
});
afterEach(cleanup);

it.each([true, false])("A02 email confirmation redirects with success=%s", async (success) => {
  const bodies: unknown[] = [];
  setPendingEmailVerificationEmail("member@example.invalid");
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/email-verification/confirm", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({}, { status: success ? 200 : 400 });
    }),
  );
  render(
    <EmailVerificationForm email="member@example.invalid" verificationCode="synthetic-code" />,
  );
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith(
      success
        ? "/auth/email-verification?status=success"
        : "/auth/email-verification?status=invalid&errorCode=AUTH014",
    ),
  );
  expect(bodies).toEqual([{ email: "member@example.invalid", verificationCode: "synthetic-code" }]);
  expect(getPendingEmailVerificationEmail()).toBe(success ? null : "member@example.invalid");
});

it("A02 resend permits retry after failure and starts cooldown only after success", async () => {
  const bodies: unknown[] = [];
  setPendingEmailVerificationEmail("member@example.invalid");
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/email-verification/resend", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({}, { status: bodies.length === 1 ? 500 : 200 });
    }),
  );
  render(<EmailVerificationForm email="" verificationCode="" />);
  const resend = screen.getByRole("button", { name: "인증 메일 재발송" });
  fireEvent.click(resend);
  await screen.findByText("재발송에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  expect(resend.hasAttribute("disabled")).toBe(false);
  fireEvent.click(resend);
  await screen.findByText("인증 메일을 다시 발송했습니다.");
  expect(screen.getByRole("button", { name: /재발송 \d+초/ }).hasAttribute("disabled")).toBe(true);
  expect(bodies).toEqual([
    { email: "member@example.invalid" },
    { email: "member@example.invalid" },
  ]);
});

it("A02 reset request can retry after failure", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/password-reset/request", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({}, { status: bodies.length === 1 ? 500 : 200 });
    }),
  );
  render(<PasswordResetRequestForm initialEmail="member@example.invalid" />);
  fireEvent.click(screen.getByRole("button", { name: "변경 링크 보내기" }));
  await screen.findByText("메일 발송에 실패했습니다. 이메일을 확인한 뒤 다시 시도해 주세요.");
  expect((screen.getByLabelText("이메일") as HTMLInputElement).value).toBe(
    "member@example.invalid",
  );
  fireEvent.click(screen.getByRole("button", { name: "변경 링크 보내기" }));
  await screen.findByText("비밀번호 변경 링크를 보냈습니다. 메일함에서 링크를 열어 주세요.");
  expect(screen.getByRole("button", { name: "다시 보내기" })).toBeTruthy();
  expect(bodies).toEqual([
    { email: "member@example.invalid" },
    { email: "member@example.invalid" },
  ]);
});

it("A02 valid reset confirms the code and returns to login", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/password-reset/confirm", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({});
    }),
  );
  render(<PasswordResetForm email="member@example.invalid" resetCode="synthetic-code" />);
  fireEvent.change(screen.getByLabelText("새 비밀번호"), {
    target: { value: "synthetic-password" },
  });
  fireEvent.change(screen.getByLabelText("새 비밀번호 확인"), {
    target: { value: "synthetic-password" },
  });
  fireEvent.submit(screen.getByRole("form", { name: "비밀번호 변경 폼" }));
  expect((await screen.findByRole("status")).textContent).toBe(
    "비밀번호가 변경되었습니다. 로그인 화면으로 이동합니다.",
  );
  expect(bodies).toEqual([
    {
      email: "member@example.invalid",
      resetCode: "synthetic-code",
      newPassword: "synthetic-password",
    },
  ]);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/login"), { timeout: 2500 });
});

it.each(["cancel", "failure", "success"] as const)(
  "A02 Google local account connection %s",
  async (outcome) => {
    const bodies: unknown[] = [];
    setGoogleOAuthIntent("login");
    server.use(
      http.post(API_BASE_URL + "/api/v1/auth/google/connect", async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(
          { accessToken: "synthetic-access", refreshToken: "synthetic-refresh" },
          { status: outcome === "failure" ? 400 : 200 },
        );
      }),
    );
    render(
      <GoogleCallbackPage
        searchParams={{
          tempToken: "synthetic-temp",
          signupRequired: "true",
          connectedToLocal: "true",
        }}
      />,
    );
    await screen.findByText("이미 가입된 계정이 있습니다. 구글 계정을 연결하시겠어요?");
    fireEvent.click(
      screen.getByRole("button", { name: outcome === "cancel" ? "취소" : "연결하기" }),
    );
    if (outcome === "failure") {
      await screen.findByText("계정 연결에 실패했습니다. 다시 시도해 주세요.");
      expect(mocks.replace).not.toHaveBeenCalled();
    } else {
      await waitFor(() =>
        expect(mocks.replace).toHaveBeenCalledWith(outcome === "cancel" ? "/login" : "/"),
      );
    }
    expect(bodies).toEqual(outcome === "cancel" ? [] : [{ tempToken: "synthetic-temp" }]);
    expect(getGoogleOAuthIntent()).toBeNull();
    expect(getAccessToken()).toBe(outcome === "success" ? "synthetic-access" : null);
  },
);

it("A02 Google callback uses stored safe return path after login", async () => {
  const bodies: unknown[] = [];
  setGoogleOAuthIntent("login", "//example.invalid/redirect");
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/google/login", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({
        accessToken: "synthetic-access",
        refreshToken: "synthetic-refresh",
      });
    }),
  );
  render(<GoogleCallbackPage searchParams={{ tempToken: "synthetic-temp" }} />);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/"));
  expect(bodies).toEqual([{ tempToken: "synthetic-temp" }]);
  expect(getGoogleOAuthIntent()).toBeNull();
  expect(getAccessToken()).toBe("synthetic-access");
});

it("A03 authenticated Google connect uses the session and returns to mypage", async () => {
  const headers: (string | null)[] = [];
  setTokens("synthetic-old", "synthetic-refresh");
  setGoogleOAuthIntent("connect");
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/google/connect", ({ request }) => {
      headers.push(request.headers.get("authorization"));
      return HttpResponse.json({
        accessToken: "synthetic-new",
        refreshToken: "synthetic-new-refresh",
      });
    }),
  );
  render(<GoogleCallbackPage searchParams={{ tempToken: "synthetic-temp" }} />);
  await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/mypage"));
  expect(headers).toEqual(["Bearer synthetic-old"]);
  expect(getAccessToken()).toBe("synthetic-new");
  expect(getGoogleOAuthIntent()).toBeNull();
});

it("A03 profile save retains edits on failure and refreshes session after retry", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.patch(API_BASE_URL + "/api/v1/users/me", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({}, { status: bodies.length === 1 ? 500 : 200 });
    }),
  );
  render(<MyPage />);
  fireEvent.click(screen.getByRole("button", { name: "정보 수정" }));
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "  변경 회원  " } });
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(mocks.error).toHaveBeenCalled());
  expect((screen.getByLabelText("이름") as HTMLInputElement).value).toBe("  변경 회원  ");
  expect(mocks.refreshSession).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("회원 정보를 수정했습니다."));
  expect(mocks.refreshSession).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "정보 수정" })).toBeTruthy();
  expect(bodies).toEqual([
    { name: "변경 회원", email: "member@example.invalid", birthDate: "1990-01-02" },
    { name: "변경 회원", email: "member@example.invalid", birthDate: "1990-01-02" },
  ]);
});

it("A03 cancel resets edits and password mismatch prevents saving", () => {
  render(<MyPage />);
  fireEvent.click(screen.getByRole("button", { name: "정보 수정" }));
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "임시 이름" } });
  fireEvent.change(screen.getByLabelText("새 비밀번호"), {
    target: { value: "synthetic-password" },
  });
  fireEvent.change(screen.getByLabelText("비밀번호 확인"), {
    target: { value: "different-password" },
  });
  expect(screen.getByRole("button", { name: "확인" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  fireEvent.click(screen.getByRole("button", { name: "정보 수정" }));
  expect((screen.getByLabelText("이름") as HTMLInputElement).value).toBe("합성 회원");
  expect((screen.getByLabelText("새 비밀번호") as HTMLInputElement).value).toBe("");
});
