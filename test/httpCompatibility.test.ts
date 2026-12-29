import { expect, it } from "vitest";
import client, { publicClient } from "@/api/client/publicClient";
import * as legacy from "@/api/client/tokenStorage";
import * as http from "@fsd/shared/api/http";

it("shares one HTTP client and token state during the transition", () => {
  expect(client).toBe(http.publicClient);
  expect(publicClient).toBe(client);
  for (const [name, value] of Object.entries(legacy)) {
    expect(http[name as keyof typeof http]).toBe(value);
  }
  const version = legacy.getTokenStateVersion();
  try {
    http.setTokens("example-access", "example-refresh");
    expect(legacy.getTokenStateVersion()).toBe(version + 1);
    expect(legacy.getAccessToken()).toBe("example-access");
  } finally {
    legacy.clearTokens();
  }
  expect(http.getRefreshToken()).toBeNull();
});
