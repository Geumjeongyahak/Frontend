import { authClient, clearTokens } from "@fsd/shared/api/http";
import type { LogoutRequestDto } from "./auth.dto";

export function clearLocalSession() {
  clearTokens();
}

export async function logout(body: LogoutRequestDto) {
  const response = await authClient.post<{ message?: string }>("/api/v1/auth/logout", body);
  clearLocalSession();
  return response.data;
}
