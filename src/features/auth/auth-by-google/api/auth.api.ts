import { authClient, publicClient, setTokens } from "@fsd/shared/api";
import type { TokenResponseDto } from "@fsd/entities/organization/user";
import type { GoogleSignupRequestDto, GoogleLoginRequestDto } from "./auth.dto";

export async function googleSignup(body: GoogleSignupRequestDto) {
  const response = await publicClient.post<TokenResponseDto>("/api/v1/auth/google/signup", body);
  setTokens(response.data.accessToken, response.data.refreshToken);
  return response.data;
}

export async function googleLogin(body: GoogleLoginRequestDto) {
  const response = await publicClient.post<TokenResponseDto>("/api/v1/auth/google/login", body);
  setTokens(response.data.accessToken, response.data.refreshToken);
  return response.data;
}

export async function connectLocalAccount(body: GoogleLoginRequestDto) {
  const response = await authClient.post<TokenResponseDto>("/api/v1/auth/google/connect", body);
  setTokens(response.data.accessToken, response.data.refreshToken);
  return response.data;
}

export async function connectGoogleToLocalAccount(body: GoogleLoginRequestDto) {
  const response = await publicClient.post<TokenResponseDto>("/api/v1/auth/google/connect", body);
  setTokens(response.data.accessToken, response.data.refreshToken);
  return response.data;
}
