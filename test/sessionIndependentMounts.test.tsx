import "./setup";

import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import {
  ACCESS_TOKEN_STORAGE_KEY,
  setTokens,
  getAccessToken,
  getRefreshToken,
} from "@/api/client/tokenStorage";
import { AppSiteHeader as Header } from "@fsd/_app/navigation";
import { LoginCard } from "@fsd/_pages/public/home";
import StaffSidebar from "@fsd/_app/navigation/staff-sidebar";
import { useAuthSession } from "@fsd/_app/session";
import {
  API_BASE_URL,
  VALID_ACCESS_TOKEN,
  VALID_REFRESH_TOKEN,
} from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

vi.mock("next/navigation", () => ({
  usePathname: () => "/staff/board",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

const meUrl = API_BASE_URL + "/api/v1/users/me";
const firstUser = { id: 7, name: "합성 사용자", role: "MANAGER" };
const nextUser = { id: 8, name: "다음 사용자", role: "TEACHER" };

afterEach(cleanup);

it("화면별 독립 조회와 같은 탭 및 다른 탭 토큰 변경을 처리한다", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  const headers: (string | null)[] = [];
  server.use(
    http.get(meUrl, ({ request }) => {
      const header = request.headers.get("authorization");
      headers.push(header);
      return HttpResponse.json(header === "Bearer " + VALID_ACCESS_TOKEN ? firstUser : nextUser);
    }),
  );

  const header = render(<Header />);
  const card = render(<LoginCard />);
  const sidebar = render(<StaffSidebar mode="expanded" />);
  await screen.findByText(firstUser.name);
  await screen.findByRole("link", { name: "대시보드" });
  await waitFor(() => expect(headers).toEqual(Array(3).fill("Bearer " + VALID_ACCESS_TOKEN)));

  act(() => setTokens("synthetic-next-access", "synthetic-next-refresh"));
  await screen.findByText(nextUser.name);
  await waitFor(() => expect(screen.queryByRole("link", { name: "대시보드" })).toBeNull());
  await waitFor(() =>
    expect(headers.slice(3)).toEqual(Array(3).fill("Bearer synthetic-next-access")),
  );

  card.unmount();
  act(() => {
    window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, VALID_ACCESS_TOKEN);
    window.dispatchEvent(new StorageEvent("storage", { key: ACCESS_TOKEN_STORAGE_KEY }));
  });
  await screen.findByRole("link", { name: "대시보드" });
  await waitFor(() =>
    expect(headers.slice(6)).toEqual(Array(2).fill("Bearer " + VALID_ACCESS_TOKEN)),
  );

  header.unmount();
  sidebar.unmount();
  act(() => setTokens("unused-access", "unused-refresh"));
  expect(headers).toHaveLength(8);
});

it("수동 재조회 중 기존 인증을 유지하고 실패 후 다시 조회한다", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  let count = 0;
  let finishFailure: (() => void) | undefined;
  const failureGate = new Promise<void>((resolve) => {
    finishFailure = resolve;
  });
  server.use(
    http.get(meUrl, async () => {
      count += 1;
      if (count === 2) {
        await failureGate;
        return HttpResponse.json({ message: "temporary" }, { status: 500 });
      }
      return HttpResponse.json(count === 1 ? firstUser : nextUser);
    }),
  );
  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("authenticated"));

  let refresh: Promise<void> | undefined;
  act(() => {
    refresh = session.result.current.refreshSession();
  });
  await waitFor(() => expect(count).toBe(2));
  expect(session.result.current.status).toBe("authenticated");
  expect(session.result.current.user).toEqual(firstUser);

  await act(async () => {
    finishFailure?.();
    await refresh;
  });
  expect(session.result.current.status).toBe("error");
  expect(session.result.current.user).toBeNull();
  expect(getAccessToken()).toBe(VALID_ACCESS_TOKEN);
  expect(getRefreshToken()).toBe(VALID_REFRESH_TOKEN);

  await act(async () => session.result.current.refreshSession());
  expect(session.result.current.status).toBe("authenticated");
  expect(session.result.current.user).toEqual(nextUser);
  expect(count).toBe(3);
  session.unmount();
});
