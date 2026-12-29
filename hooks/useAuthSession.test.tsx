import "../test/setup";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it } from "vitest";
import {
  ACCESS_TOKEN_STORAGE_KEY,
  AUTH_TOKEN_CHANGE_EVENT,
  getAccessToken,
  getRefreshToken,
  setAccessToken,
  setTokens,
} from "@/api/client/tokenStorage";
import {
  API_BASE_URL,
  VALID_ACCESS_TOKEN,
  VALID_REFRESH_TOKEN,
} from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { useAuthSession } from "./useAuthSession";

const user = { id: 7, name: "합성 사용자", role: "VOLUNTEER" };
const meUrl = API_BASE_URL + "/api/v1/users/me";

afterEach(cleanup);

it("skips the current-user request without stored tokens", async () => {
  let requests = 0;
  server.use(
    http.get(meUrl, () => {
      requests += 1;
      return HttpResponse.json(user);
    }),
  );

  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("unauthenticated"));
  expect(session.result.current.user).toBeNull();
  expect(requests).toBe(0);
  session.unmount();
});

it("fetches the current user independently for each mounted session", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  let requests = 0;
  server.use(
    http.get(meUrl, ({ request }) => {
      requests += 1;
      expect(request.headers.get("authorization")).toBe("Bearer " + VALID_ACCESS_TOKEN);
      return HttpResponse.json(user);
    }),
  );

  const first = renderHook(() => useAuthSession());
  const second = renderHook(() => useAuthSession());
  await waitFor(() => {
    expect(first.result.current.status).toBe("authenticated");
    expect(second.result.current.user?.id).toBe(user.id);
  });
  expect(requests).toBe(2);
  first.unmount();
  second.unmount();
});

it("refreshes on storage changes and stops fetching after tokens are removed", async () => {
  let requests = 0;
  server.use(
    http.get(meUrl, () => {
      requests += 1;
      return HttpResponse.json(user);
    }),
  );
  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("unauthenticated"));

  act(() => {
    window.localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, VALID_ACCESS_TOKEN);
    window.dispatchEvent(new StorageEvent("storage", { key: ACCESS_TOKEN_STORAGE_KEY }));
  });
  await waitFor(() => expect(session.result.current.status).toBe("authenticated"));
  expect(requests).toBe(1);

  act(() => {
    window.localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
    window.dispatchEvent(new StorageEvent("storage", { key: ACCESS_TOKEN_STORAGE_KEY }));
  });
  await waitFor(() => expect(session.result.current.status).toBe("unauthenticated"));
  expect(session.result.current.user).toBeNull();
  expect(requests).toBe(1);
  session.unmount();
});

it("keeps tokens and exposes an error when the current-user request fails", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  server.use(http.get(meUrl, () => HttpResponse.json({ message: "temporary" }, { status: 500 })));
  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("error"));
  expect(session.result.current.user).toBeNull();
  expect(getAccessToken()).toBe(VALID_ACCESS_TOKEN);
  expect(getRefreshToken()).toBe(VALID_REFRESH_TOKEN);
  session.unmount();
});

it("clears local tokens even when logout fails", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  let logoutRequests = 0;
  server.use(
    http.get(meUrl, () => HttpResponse.json(user)),
    http.post(API_BASE_URL + "/api/v1/auth/logout", () => {
      logoutRequests += 1;
      return HttpResponse.json({ message: "temporary" }, { status: 500 });
    }),
  );
  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("authenticated"));
  await act(async () => {
    await session.result.current.signOut();
  });
  expect(logoutRequests).toBe(1);
  expect(session.result.current.status).toBe("unauthenticated");
  expect(session.result.current.user).toBeNull();
  expect(getAccessToken()).toBeNull();
  expect(getRefreshToken()).toBeNull();
  session.unmount();
});

it("sends the refresh token before clearing local tokens on successful logout", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  const observed: unknown[] = [];
  server.use(
    http.get(meUrl, () => HttpResponse.json(user)),
    http.post(API_BASE_URL + "/api/v1/auth/logout", async ({ request }) => {
      observed.push({
        body: await request.json(),
        access: getAccessToken(),
        refresh: getRefreshToken(),
      });
      return HttpResponse.json({ message: "Logged out" });
    }),
  );
  const onChange = () => observed.push({ access: getAccessToken(), refresh: getRefreshToken() });
  window.addEventListener(AUTH_TOKEN_CHANGE_EVENT, onChange);
  const session = renderHook(() => useAuthSession());
  try {
    await waitFor(() => expect(session.result.current.status).toBe("authenticated"));
    await act(async () => session.result.current.signOut());
    expect(observed).toEqual([
      {
        body: { refreshToken: VALID_REFRESH_TOKEN },
        access: VALID_ACCESS_TOKEN,
        refresh: VALID_REFRESH_TOKEN,
      },
      { access: null, refresh: null },
    ]);
    expect(session.result.current.status).toBe("unauthenticated");
    expect(session.result.current.user).toBeNull();
  } finally {
    window.removeEventListener(AUTH_TOKEN_CHANGE_EVENT, onChange);
    session.unmount();
  }
});

it("clears an access-only session without sending logout", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  let requests = 0;
  server.use(
    http.get(meUrl, () => HttpResponse.json(user)),
    http.post(API_BASE_URL + "/api/v1/auth/logout", () => {
      requests += 1;
      return HttpResponse.json({});
    }),
  );
  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("authenticated"));
  await act(async () => session.result.current.signOut());
  expect(requests).toBe(0);
  expect(getAccessToken()).toBeNull();
  expect(getRefreshToken()).toBeNull();
  expect(session.result.current.status).toBe("unauthenticated");
  session.unmount();
});
