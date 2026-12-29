import type { AuthSessionStatus } from "./authSessionStatus";

export function canAccessAdmin(status: AuthSessionStatus, role?: string | null) {
  return status === "authenticated" && (role === "ADMIN" || role === "MANAGER");
}
