import { authClient, clearTokens } from "@fsd/shared/api";
import type { LogoutRequestDto } from "./auth.dto";

export function clearLocalSession() {
  clearTokens();
}

export async function logout(body: LogoutRequestDto) {
  const response = await authClient.post<{ message?: string }>("/api/v1/auth/logout", body);
  clearLocalSession();
  return response.data;
}

export async function logoutAllDevices() {
  const response = await authClient.post<{ message?: string }>("/api/v1/auth/logout-all");
  clearTokens();
  return response.data;
}
