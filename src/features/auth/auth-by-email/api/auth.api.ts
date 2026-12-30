import { publicClient, setTokens } from "@fsd/shared/api";
import type { TokenResponseDto } from "@fsd/entities/organization/user";
import type {
  SignupRequestDto,
  LoginRequestDto,
  AdminLoginRequestDto,
  AuthMessageResponseDto,
  EmailVerificationConfirmRequestDto,
  EmailVerificationResendRequestDto,
  PasswordResetRequestDto,
  PasswordResetConfirmRequestDto,
} from "./auth.dto";

export async function signup(body: SignupRequestDto) {
  const response = await publicClient.post<AuthMessageResponseDto>("/api/v1/auth/signup", body);
  return response.data;
}

export async function confirmEmailVerification(body: EmailVerificationConfirmRequestDto) {
  const response = await publicClient.post<AuthMessageResponseDto>(
    "/api/v1/auth/email-verification/confirm",
    body,
  );
  return response.data;
}

export async function resendEmailVerification(body: EmailVerificationResendRequestDto) {
  const response = await publicClient.post<AuthMessageResponseDto>(
    "/api/v1/auth/email-verification/resend",
    body,
  );
  return response.data;
}

export async function requestPasswordReset(body: PasswordResetRequestDto) {
  const response = await publicClient.post<AuthMessageResponseDto>(
    "/api/v1/auth/password-reset/request",
    body,
  );
  return response.data;
}

export async function confirmPasswordReset(body: PasswordResetConfirmRequestDto) {
  const response = await publicClient.post<AuthMessageResponseDto>(
    "/api/v1/auth/password-reset/confirm",
    body,
  );
  return response.data;
}

export async function login(body: LoginRequestDto) {
  const response = await publicClient.post<TokenResponseDto>("/api/v1/auth/login", body);
  setTokens(response.data.accessToken, response.data.refreshToken);
  return response.data;
}

export async function adminLogin(body: AdminLoginRequestDto) {
  const response = await publicClient.post<TokenResponseDto>("/api/v1/auth/admin/login", body);
  setTokens(response.data.accessToken, response.data.refreshToken);
  return response.data;
}
