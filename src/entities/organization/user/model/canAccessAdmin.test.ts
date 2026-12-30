import { describe, expect, it } from "vitest";
import type { AuthSessionStatus } from "./authSessionStatus";
import { canAccessAdmin } from "./canAccessAdmin";

describe("canAccessAdmin", () => {
  it.each(["ADMIN", "MANAGER"])("allows authenticated %s", (role) => {
    expect(canAccessAdmin("authenticated", role)).toBe(true);
  });

  it.each([undefined, null, "", "VOLUNTEER", "admin"])(
    "rejects an authenticated user with role %s",
    (role) => {
      expect(canAccessAdmin("authenticated", role)).toBe(false);
    },
  );

  it.each(["loading", "unauthenticated", "error"] satisfies AuthSessionStatus[])(
    "rejects %s even with an admin role",
    (status) => {
      expect(canAccessAdmin(status, "ADMIN")).toBe(false);
      expect(canAccessAdmin(status, "MANAGER")).toBe(false);
    },
  );
});
