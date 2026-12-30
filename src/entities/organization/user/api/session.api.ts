import type { AxiosRequestConfig } from "axios";
import { publicClient, setTokens } from "@fsd/shared/api";
import type { RefreshTokenRequestDto, TokenResponseDto } from "./session.dto";

export async function refreshSession(body: RefreshTokenRequestDto) {
  const config: AxiosRequestConfig & { _skipAuthRefresh: boolean } = { _skipAuthRefresh: true };
  const response = await publicClient.post<TokenResponseDto>("/api/v1/auth/refresh", body, config);
  return response.data;
}

// Explicit refresh also persists the returned token pair.
export async function refreshToken(body: RefreshTokenRequestDto) {
  const tokens = await refreshSession(body);
  setTokens(tokens.accessToken, tokens.refreshToken);
  return tokens;
}
