import { afterEach, expect, it } from "vitest";
import { createRefreshHandler } from "./refreshHandler";
import { clearTokens, getAccessToken, setTokens } from "./tokenStorage";

afterEach(() => clearTokens());

it("recovers after an unconfigured or synchronously failing refresh", async () => {
  const handler = createRefreshHandler();
  setTokens("old-access", "old-refresh");
  await expect(handler.refreshAccessToken()).rejects.toThrow("Auth refresh is not configured.");

  handler.configure(() => {
    throw new Error("synchronous failure");
  });
  await expect(handler.refreshAccessToken()).rejects.toThrow("synchronous failure");

  handler.configure(async ({ refreshToken }) => {
    expect(refreshToken).toBe("old-refresh");
    return { accessToken: "new-access", refreshToken: "new-refresh" };
  });
  await expect(handler.refreshAccessToken()).resolves.toEqual({
    accessToken: "new-access",
    refreshToken: "new-refresh",
  });
  expect(getAccessToken()).toBe("new-access");
});
