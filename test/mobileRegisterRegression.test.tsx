import "./setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { RegisterScreen } from "@fsd/_pages/auth/register";
import MobileRegisterPage from "@/pwa/components/MobileRegisterPage";
import { getPendingEmailVerificationEmail } from "@/components/auth/emailVerificationSession";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.clearAllMocks();
});

it("모바일 가입은 입력을 유지하고 실패 후 재시도하여 이메일 인증으로 이동한다", async () => {
  const requests: unknown[] = [];
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/signup", async ({ request }) => {
      requests.push(await request.json());
      return requests.length === 1
        ? HttpResponse.json({ code: "BIZ-01-002" }, { status: 409 })
        : HttpResponse.json({ message: "ok" });
    }),
  );
  const { container } = render(<MobileRegisterPage />);
  const submit = screen.getByRole("button", { name: "회원가입" });
  expect(submit.hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText("이메일"), {
    target: { value: "member@example.invalid" },
  });
  fireEvent.change(screen.getByLabelText("비밀번호", { exact: true }), {
    target: { value: "synthetic-password" },
  });
  fireEvent.change(screen.getByLabelText("비밀번호 확인"), { target: { value: "different" } });
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: " 합성 회원 " } });
  const date = container.querySelector<HTMLInputElement>('input[name="birthDate"]')!;
  fireEvent.change(date, { target: { value: "1990-01-02" } });
  fireEvent.change(screen.getByLabelText("전화번호"), { target: { value: "01012345678" } });
  expect(screen.getByLabelText("생년월일")).toHaveProperty("value", "90.01.02");
  expect(submit.hasAttribute("disabled")).toBe(true);
  fireEvent.change(screen.getByLabelText("비밀번호 확인"), {
    target: { value: "synthetic-password" },
  });
  fireEvent.click(submit);
  await screen.findByText("이미 사용 중인 이메일입니다.");
  expect(screen.getByLabelText("이메일")).toHaveProperty("value", "member@example.invalid");
  expect(getPendingEmailVerificationEmail()).toBeNull();
  expect(navigation.replace).not.toHaveBeenCalled();
  fireEvent.click(submit);
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/auth/email-verification"));
  expect(getPendingEmailVerificationEmail()).toBe("member@example.invalid");
  expect(requests).toEqual(
    Array(2).fill({
      password: "synthetic-password",
      name: "합성 회원",
      email: "member@example.invalid",
      birthDate: "1990-01-02",
      phoneNumber: "010-1234-5678",
    }),
  );
  expect(screen.getByRole("link", { name: "로그인" }).getAttribute("href")).toBe("/login");
});

it("PC와 모바일 가입 화면을 함께 구성한다", () => {
  const { container } = render(<RegisterScreen />);
  const submits = container.querySelectorAll('button[type="submit"]');
  expect(Array.from(submits, (button) => button.textContent)).toEqual(["회원가입", "회원가입"]);
  expect(container.querySelector("#mobile-register-email")).toBeTruthy();
  expect(container.querySelector("#register-email")).toBeTruthy();
});
