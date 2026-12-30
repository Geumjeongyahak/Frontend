import { expect, it } from "vitest";
import {
  publicClient,
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
} from "@fsd/shared/api";
import * as http from "@fsd/shared/api/http";

it("shares one HTTP client and token state across public entry points", () => {
  expect(publicClient).toBe(http.publicClient);
  expect(getAccessToken).toBe(http.getAccessToken);
  expect(getRefreshToken).toBe(http.getRefreshToken);
  const version = http.getTokenStateVersion();
  try {
    setTokens("example-access", "example-refresh");
    expect(http.getTokenStateVersion()).toBe(version + 1);
    expect(http.getAccessToken()).toBe("example-access");
  } finally {
    clearTokens();
  }
  expect(http.getRefreshToken()).toBeNull();
});
