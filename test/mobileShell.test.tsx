// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MobileRequestShell from "@/pwa/requests/components/MobileRequestShell";
import AuthStatusSpinner from "@/pwa/pages/mobile-home/components/AuthStatusSpinner";
import { useAppBackNavigation } from "@/hooks/useAppBackNavigation";
import {
  AuthStatusSpinner as PublicSpinner,
  MobileRequestShell as PublicShell,
} from "@fsd/shared/ui";
import { useAppBackNavigation as publicBack } from "@fsd/shared/lib";

const navigation = vi.hoisted(() => ({ pathname: "/", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ replace: navigation.replace }),
}));

function BackButton() {
  const { handleBack } = useAppBackNavigation();
  return <button onClick={handleBack}>뒤로</button>;
}

beforeEach(() => {
  navigation.pathname = "/";
  navigation.replace.mockReset();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: true })),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("mobile shell navigation", () => {
  it("keeps legacy imports connected to the shared public entries", () => {
    expect(MobileRequestShell).toBe(PublicShell);
    expect(AuthStatusSpinner).toBe(PublicSpinner);
    expect(useAppBackNavigation).toBe(publicBack);
  });

  it("renders content and sends the back action to the supplied fallback", () => {
    navigation.pathname = "/schedule";
    const { container } = render(
      <MobileRequestShell title="시간표" eyebrow="교원" description="주간" backHref="/staff">
        <AuthStatusSpinner size="3rem" />
        <p>내용</p>
      </MobileRequestShell>,
    );
    expect(container.querySelector("main h1")?.textContent).toBe("시간표");
    expect(screen.getByText("교원")).toBeTruthy();
    expect(screen.getByText("주간")).toBeTruthy();
    expect(screen.getByText("내용")).toBeTruthy();
    expect(container.querySelector("span[aria-hidden=true]")).toBeTruthy();
    fireEvent.click(container.querySelector("button")!);
    expect(navigation.replace).toHaveBeenCalledWith("/staff");
  });

  it("confirms mobile home exit and only closes when accepted", () => {
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const close = vi.spyOn(window, "close").mockImplementation(() => {});
    render(<BackButton />);
    fireEvent.click(screen.getByText("뒤로"));
    expect(close).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("뒤로"));
    expect(confirm).toHaveBeenCalledWith("종료하시겠습니까?");
    expect(close).toHaveBeenCalledOnce();
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it("uses the route target away from home", () => {
    navigation.pathname = "/requests/class/15/proposals";
    const confirm = vi.spyOn(window, "confirm");
    render(<BackButton />);
    fireEvent.click(screen.getByText("뒤로"));
    expect(navigation.replace).toHaveBeenCalledWith("/requests/class");
    expect(confirm).not.toHaveBeenCalled();
  });
});
