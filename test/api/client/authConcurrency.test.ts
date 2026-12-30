import "@/test/setup";

import type { AxiosRequestConfig } from "axios";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";

import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import authClient from "@/api/client/authClient";
import * as tokens from "@/api/client/tokenStorage";

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

afterEach(() => vi.restoreAllMocks());

it("shares one refresh across simultaneous 401s and retries each request once", async () => {
  const bothWaiting = gate();
  const releaseRefresh = gate();
  const getItem = Storage.prototype.getItem;
  let refreshWaiters = 0;
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (this: Storage, key: string) {
    if (this === window.localStorage && key === tokens.REFRESH_TOKEN_STORAGE_KEY) {
      if (++refreshWaiters === 2) bothWaiting.release();
    }
    return getItem.call(this, key);
  });

  const attempts: Record<string, Array<string | null>> = { first: [], second: [] };
  let refreshes = 0;
  tokens.setTokens("expired-access", "old-refresh");
  server.use(
    http.get(API_BASE_URL + "/api/v1/protected/:id", ({ request, params }) => {
      const id = String(params.id);
      const authorization = request.headers.get("authorization");
      attempts[id].push(authorization);
      return authorization === "Bearer new-access"
        ? HttpResponse.json({ id })
        : HttpResponse.json({}, { status: 401 });
    }),
    http.post(API_BASE_URL + "/api/v1/auth/refresh", async () => {
      refreshes++;
      await releaseRefresh.promise;
      return HttpResponse.json({
        accessToken: "new-access",
        refreshToken: "new-refresh",
        tokenType: "Bearer",
      });
    }),
  );

  const requests = Promise.all([
    authClient.get("/api/v1/protected/first"),
    authClient.get("/api/v1/protected/second"),
  ]);
  await bothWaiting.promise;
  releaseRefresh.release();
  const responses = await requests;
  expect(responses.map((response) => response.data.id)).toEqual(["first", "second"]);
  expect(refreshes).toBe(1);
  expect(attempts).toEqual({
    first: ["Bearer expired-access", "Bearer new-access"],
    second: ["Bearer expired-access", "Bearer new-access"],
  });
  expect(tokens.getAccessToken()).toBe("new-access");
});

it("does not overwrite a different session when an older refresh succeeds late", async () => {
  const started = gate();
  const releaseRefresh = gate();
  let protectedAttempts = 0;
  tokens.setTokens("old-access", "old-refresh");
  server.use(
    http.get(API_BASE_URL + "/api/v1/protected/profile", () => {
      protectedAttempts++;
      return HttpResponse.json({}, { status: 401 });
    }),
    http.post(API_BASE_URL + "/api/v1/auth/refresh", async () => {
      started.release();
      await releaseRefresh.promise;
      return HttpResponse.json({
        accessToken: "stale-access",
        refreshToken: "stale-refresh",
        tokenType: "Bearer",
      });
    }),
  );

  const request = authClient.get("/api/v1/protected/profile");
  const rejected = expect(request).rejects.toThrow("Auth state changed while refreshing token.");
  await started.promise;
  tokens.setTokens("other-access", "other-refresh");
  releaseRefresh.release();
  await rejected;
  expect(protectedAttempts).toBe(1);
  expect(tokens.getAccessToken()).toBe("other-access");
  expect(tokens.getRefreshToken()).toBe("other-refresh");
});

it("does not refresh or retry a request marked _skipAuthRefresh", async () => {
  let attempts = 0;
  let refreshes = 0;
  tokens.setTokens("expired-access", "old-refresh");
  server.use(
    http.get(API_BASE_URL + "/api/v1/protected/profile", () => {
      attempts++;
      return HttpResponse.json({}, { status: 401 });
    }),
    http.post(API_BASE_URL + "/api/v1/auth/refresh", () => {
      refreshes++;
      return HttpResponse.json({}, { status: 401 });
    }),
  );
  const config = { _skipAuthRefresh: true } as AxiosRequestConfig & { _skipAuthRefresh: boolean };
  await expect(authClient.get("/api/v1/protected/profile", config)).rejects.toMatchObject({
    response: { status: 401 },
  });
  expect(attempts).toBe(1);
  expect(refreshes).toBe(0);
  expect(tokens.getAccessToken()).toBe("expired-access");
  expect(tokens.getRefreshToken()).toBe("old-refresh");
});
