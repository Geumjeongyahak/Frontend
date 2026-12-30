import "./setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { GoogleSignupForm } from "@fsd/_pages/auth/google-signup";
import { setGoogleOAuthIntent, getGoogleOAuthIntent } from "@fsd/features/auth/auth-by-google";
import { getAccessToken } from "@fsd/shared/api/http";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
afterEach(() => {
  cleanup();
  navigation.replace.mockClear();
});

it("requires a Google signup token", () => {
  render(<GoogleSignupForm searchParams={{ name: "합성 회원" }} />);
  expect(screen.getByText("구글 회원가입 정보를 다시 확인해 주세요.")).toBeTruthy();
  expect(
    (screen.getByRole("button", { name: "추가 정보 제출" }) as HTMLButtonElement).disabled,
  ).toBe(true);
});

it("retains input after signup failure and retries with the safe return path", async () => {
  const bodies: unknown[] = [];
  setGoogleOAuthIntent("login", "/admin");
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/google/signup", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(
        { accessToken: "synthetic-access", refreshToken: "synthetic-refresh" },
        { status: bodies.length === 1 ? 400 : 200 },
      );
    }),
  );
  render(<GoogleSignupForm searchParams={{ tempToken: "synthetic-temp", name: "합성 회원" }} />);
  fireEvent.change(screen.getByLabelText("생년월일"), { target: { value: "1990-01-02" } });
  fireEvent.change(screen.getByLabelText("전화번호"), { target: { value: "01012345678" } });
  fireEvent.click(screen.getByRole("button", { name: "추가 정보 제출" }));
  await screen.findByText("구글 회원가입 처리에 실패했습니다. 입력 정보를 확인해 주세요.");
  expect((screen.getByLabelText("전화번호") as HTMLInputElement).value).toBe("010-1234-5678");
  expect(getGoogleOAuthIntent()).toBe("login");
  expect(getAccessToken()).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "추가 정보 제출" }));
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/admin"));
  expect(bodies).toEqual(
    Array(2).fill({
      tempToken: "synthetic-temp",
      name: "합성 회원",
      birthDate: "1990-01-02",
      phoneNumber: "010-1234-5678",
    }),
  );
  expect(getGoogleOAuthIntent()).toBeNull();
  expect(getAccessToken()).toBe("synthetic-access");
});
