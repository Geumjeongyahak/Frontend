import "./setup";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clearTokens, setAccessToken, setRefreshToken } from "@/api/client/tokenStorage";
import { useAuthSession } from "@fsd/entities/organization/user";
import { useProtectedHomeNavigation } from "@/components/home/useProtectedHomeNavigation";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  info: vi.fn(),
  refresh: vi.fn(async () => {}),
  session: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("react-toastify", () => ({ toast: { info: mocks.info } }));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  useAuthSession: mocks.session,
}));

function session(status: ReturnType<typeof useAuthSession>["status"]) {
  mocks.session.mockReturnValue({
    status,
    user: status === "authenticated" ? { name: "합성 교원" } : null,
    refreshSession: mocks.refresh,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  clearTokens();
  session("unauthenticated");
});

afterEach(() => {
  clearTokens();
  vi.useRealTimers();
});

it.each(["access", "refresh"] as const)("waits for a stored %s token while loading", (token) => {
  if (token === "access") setAccessToken("synthetic");
  else setRefreshToken("synthetic");
  session("loading");
  const { result } = renderHook(() => useProtectedHomeNavigation());
  expect(result.current.isAuthLoading).toBe(true);
  act(() => result.current.navigateWhenAuthenticated("/schedule"));
  vi.runAllTimers();
  expect(mocks.push).not.toHaveBeenCalled();
  expect(mocks.info).not.toHaveBeenCalled();
  expect(mocks.refresh).not.toHaveBeenCalled();
});

it("retries a failed stored session without redirecting, including refresh rejection", async () => {
  setAccessToken("synthetic");
  session("error");
  mocks.refresh.mockRejectedValueOnce(new Error("offline"));
  const { result } = renderHook(() => useProtectedHomeNavigation());
  await act(async () => result.current.navigateWhenAuthenticated("/schedule"));
  vi.runAllTimers();
  expect(mocks.refresh).toHaveBeenCalledTimes(1);
  expect(mocks.push).not.toHaveBeenCalled();
  expect(mocks.info).not.toHaveBeenCalled();
});

it.each(["loading", "error", "unauthenticated"] as const)(
  "shows the login notice and delays navigation without a token for %s",
  (status) => {
    session(status);
    const { result } = renderHook(() => useProtectedHomeNavigation());
    act(() => result.current.navigateWhenAuthenticated("/schedule"));
    expect(mocks.info).toHaveBeenCalledWith("로그인이 필요합니다.", {
      toastId: "home-login-required",
    });
    expect(mocks.push).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(899));
    expect(mocks.push).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(mocks.push).toHaveBeenCalledExactlyOnceWith("/login");
  },
);

it("navigates immediately for an authenticated session", () => {
  session("authenticated");
  const { result } = renderHook(() => useProtectedHomeNavigation());
  expect(result.current.isAuthenticated).toBe(true);
  expect(result.current.user).toEqual({ name: "합성 교원" });
  act(() => result.current.navigateWhenAuthenticated("/schedule"));
  expect(mocks.push).toHaveBeenCalledExactlyOnceWith("/schedule");
  expect(mocks.info).not.toHaveBeenCalled();
});
