import { render, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AppBackNavigationGuard } from "@fsd/_app/navigation";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(window.location.search),
  useRouter: () => ({ replace }),
}));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.sessionStorage.clear();
  history.replaceState(null, "", "/");
  replace.mockClear();
});

it("검색 조건을 보존하고 상위 목록으로 한 번만 이동한 뒤 리스너를 해제한다", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  history.replaceState({ sample: 1 }, "", "/staff/archive/meeting-records/3?page=2");
  const first = render(<AppBackNavigationGuard />);
  expect(history.state).toMatchObject({
    sample: 1,
    __geumjeong_app_back_guard__: "/staff/archive/meeting-records/3?page=2",
  });
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(replace).toHaveBeenCalledWith("/staff/archive/meeting-records");
  first.unmount();
  window.dispatchEvent(new PopStateEvent("popstate"));
  expect(replace).toHaveBeenCalledTimes(1);
  history.replaceState({}, "", "/staff/archive/meeting-records");
  const push = vi.spyOn(history, "pushState");
  render(<AppBackNavigationGuard />);
  expect(push).not.toHaveBeenCalled();
  expect(history.state.__geumjeong_app_back_guard__).toBe("/staff/archive/meeting-records");
  expect(sessionStorage.getItem("__geumjeong_app_back_skip_once__")).toBeNull();
});
