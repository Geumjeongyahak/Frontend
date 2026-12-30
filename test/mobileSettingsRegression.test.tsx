import "./setup";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MobileSettingsPage from "@/pwa/components/MobileSettingsPage";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  sync: vi.fn(async () => {}),
  info: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  request: vi.fn(async () => "granted"),
  query: vi.fn(async () => ({ state: "prompt" })),
  position: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/settings",
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock("react-toastify", () => ({
  toast: { info: mocks.info, success: mocks.success, error: mocks.error },
}));
vi.mock("@/pwa/lib/pushNotifications", () => ({ syncPushSubscription: mocks.sync }));
vi.mock("@fsd/features/notifications/subscribe-push", () => ({ syncPushSubscription: mocks.sync }));

const permissions = Object.getOwnPropertyDescriptor(navigator, "permissions");
const geolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true })),
  );
  vi.stubGlobal("Notification", { permission: "default", requestPermission: mocks.request });
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value: { query: mocks.query },
  });
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: mocks.position },
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  if (permissions) Object.defineProperty(navigator, "permissions", permissions);
  else Reflect.deleteProperty(navigator, "permissions");
  if (geolocation) Object.defineProperty(navigator, "geolocation", geolocation);
  else Reflect.deleteProperty(navigator, "geolocation");
});

it("requests notification permission on interaction and reports subscription failure", async () => {
  mocks.sync.mockRejectedValueOnce(new Error("offline"));
  render(<MobileSettingsPage />);
  await waitFor(() => expect(mocks.query).toHaveBeenCalled());
  expect(mocks.request).not.toHaveBeenCalled();
  expect(mocks.sync).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: "알림 허용" }));
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith(
      "알림 구독 설정에 실패했습니다. 잠시 후 다시 시도해 주세요.",
    ),
  );
  expect(mocks.request).toHaveBeenCalledOnce();
  expect(mocks.sync).toHaveBeenCalledExactlyOnceWith();
  expect(mocks.success).toHaveBeenCalledWith("알림 권한을 허용했습니다.");
});

it("does not subscribe when notification permission is denied", async () => {
  mocks.request.mockResolvedValueOnce("denied");
  render(<MobileSettingsPage />);
  fireEvent.click(screen.getByRole("checkbox", { name: "알림 허용" }));
  await waitFor(() =>
    expect(mocks.info).toHaveBeenCalledWith(expect.stringContaining("알림 권한이 차단")),
  );
  expect(mocks.sync).not.toHaveBeenCalled();
});

it("refreshes location on focus, requests position only on click and returns to my page", async () => {
  render(<MobileSettingsPage />);
  await waitFor(() => expect(mocks.query).toHaveBeenCalled());
  mocks.query.mockResolvedValueOnce({ state: "granted" });
  act(() => window.dispatchEvent(new Event("focus")));
  await waitFor(() =>
    expect(
      (screen.getByRole("checkbox", { name: "위치 권한 허용" }) as HTMLInputElement).checked,
    ).toBe(true),
  );
  expect(mocks.position).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: "위치 권한 허용" }));
  expect(mocks.info).toHaveBeenCalledWith(expect.stringContaining("위치 권한이 현재 허용"));
  expect(mocks.position).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "마이페이지로 이동" }));
  expect(mocks.replace).toHaveBeenCalledWith("/mypage");
});

it("requests location on demand and reports a denied result", async () => {
  render(<MobileSettingsPage />);
  await waitFor(() => expect(mocks.query).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("checkbox", { name: "위치 권한 허용" }));
  expect(mocks.position).toHaveBeenCalledOnce();
  const failure = mocks.position.mock.calls[0][1] as unknown as (error: {
    code: number;
    PERMISSION_DENIED: number;
  }) => void;
  await act(async () => failure({ code: 1, PERMISSION_DENIED: 1 }));
  await waitFor(() =>
    expect(mocks.info).toHaveBeenCalledWith(expect.stringContaining("위치 권한이 차단")),
  );
});
