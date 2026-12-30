import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { HomePage } from "@fsd/_pages/public/home";

vi.mock("@fsd/_pages/public/home/ui/DesktopHomePage", () => ({
  DesktopHomePage: () => <div>데스크톱 홈</div>,
}));
vi.mock("@fsd/_pages/public/home/ui/mobile/MobileHomeScreen", () => ({
  default: () => <div>모바일 홈</div>,
}));

it("mounts both home views and logs the deployment target", () => {
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    render(<HomePage />);
    expect(screen.getByText("데스크톱 홈")).toBeTruthy();
    expect(screen.getByText("모바일 홈")).toBeTruthy();
    expect(screen.getByText("연락처 051)515-7548")).toBeTruthy();
    expect(screen.getByText("부산광역시 금정구 동부곡로 12번길 39")).toBeTruthy();
    expect(log).toHaveBeenCalledWith("DEPLOY_TARGET:", process.env.NEXT_PUBLIC_DEPLOY_TARGET);
  } finally {
    log.mockRestore();
  }
});
