import "./setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MobileMyPage from "@fsd/_app/routes/mobile-account-my-page";
import { useAuthSession } from "@fsd/_app/session";
import { setAccessToken } from "@fsd/shared/api/http";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }));
const actions = vi.hoisted(() => ({
  refresh: vi.fn(),
  signOut: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@fsd/_app/session", () => ({ useAuthSession: vi.fn() }));
vi.mock("@fsd/shared/lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/shared/lib")>()),
  useAppBackNavigation: () => ({ handleBack: navigation.back }),
}));
vi.mock("react-toastify", () => ({ toast: { success: actions.success, error: actions.error } }));

const user = {
  id: 7,
  name: "합성 교원",
  email: "teacher@example.test",
  phoneNumber: "010-1234-5678",
  birthDate: "1990-01-02",
  role: "VOLUNTEER" as const,
  department: { name: "합성 부서" },
};

beforeEach(() => {
  vi.clearAllMocks();
  setAccessToken(VALID_ACCESS_TOKEN);
  vi.mocked(useAuthSession).mockReturnValue({
    status: "authenticated",
    user,
    refreshSession: actions.refresh,
    signOut: actions.signOut,
  } as ReturnType<typeof useAuthSession>);
});

afterEach(cleanup);

it.each([
  ["loading", "회원 정보 확인 중..."],
  ["unauthenticated", "로그인이 필요한 페이지입니다."],
  ["error", "회원 정보를 불러오지 못했습니다."],
] as const)("shows the %s session state without private details", (status, message) => {
  vi.mocked(useAuthSession).mockReturnValue({
    status,
    user: null,
    refreshSession: actions.refresh,
    signOut: actions.signOut,
  } as ReturnType<typeof useAuthSession>);
  render(<MobileMyPage />);
  expect(screen.getByText(message)).toBeTruthy();
  expect(screen.queryByText(user.email)).toBeNull();
  expect(screen.queryByRole("button", { name: "정보 수정" })).toBeNull();
  if (status === "unauthenticated")
    expect(screen.getByRole("link", { name: "로그인" }).getAttribute("href")).toBe("/login");
});

it("shows profile, navigates to settings and signs out before returning home", async () => {
  let finishSignOut!: () => void;
  actions.signOut.mockReturnValue(
    new Promise<void>((resolve) => {
      finishSignOut = resolve;
    }),
  );
  render(<MobileMyPage />);
  expect(screen.getByText(user.email)).toBeTruthy();
  expect(screen.getByText("교원")).toBeTruthy();
  expect(screen.getByText("합성 부서")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "환경 설정" }));
  expect(navigation.push).toHaveBeenCalledWith("/settings");
  fireEvent.click(screen.getByRole("button", { name: "로그아웃" }));
  expect(actions.signOut).toHaveBeenCalledOnce();
  expect(navigation.replace).not.toHaveBeenCalled();
  finishSignOut();
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/", { scroll: true }));
});

it("cancels edits and restores the current profile when editing again", () => {
  render(<MobileMyPage />);
  fireEvent.click(screen.getByRole("button", { name: "정보 수정" }));
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: "임시 이름" } });
  fireEvent.click(screen.getByRole("button", { name: "취소" }));
  expect(screen.getByText(user.name)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "정보 수정" }));
  expect((screen.getByLabelText("이름") as HTMLInputElement).value).toBe(user.name);
});

it("keeps the draft on failure and refreshes after a successful retry", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.patch(API_BASE_URL + "/api/v1/users/me", async ({ request }) => {
      bodies.push(await request.json());
      return bodies.length === 1
        ? HttpResponse.json({ message: "수정 실패" }, { status: 500 })
        : HttpResponse.json({ ...user, name: "수정 이름" });
    }),
  );
  render(<MobileMyPage />);
  fireEvent.click(screen.getByRole("button", { name: "정보 수정" }));
  fireEvent.change(screen.getByLabelText("이름"), { target: { value: " 수정 이름 " } });
  fireEvent.change(screen.getByLabelText("새 비밀번호"), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText("비밀번호 확인"), { target: { value: "different123" } });
  expect((screen.getByRole("button", { name: "확인" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByText("비밀번호와 비밀번호 확인이 일치하지 않습니다.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("비밀번호 확인"), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(actions.error).toHaveBeenCalledOnce());
  expect(actions.refresh).not.toHaveBeenCalled();
  expect((screen.getByLabelText("이름") as HTMLInputElement).value).toBe(" 수정 이름 ");
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  await waitFor(() => expect(actions.success).toHaveBeenCalledOnce());
  expect(actions.refresh).toHaveBeenCalledOnce();
  expect(bodies).toEqual(
    Array(2).fill({
      name: "수정 이름",
      email: user.email,
      phoneNumber: user.phoneNumber,
      birthDate: user.birthDate,
      password: "password123",
    }),
  );
  expect(screen.getByRole("button", { name: "정보 수정" })).toBeTruthy();
});
