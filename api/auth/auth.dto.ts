export type { RefreshTokenRequestDto, TokenResponseDto } from "@fsd/entities/organization/user";
export type { LogoutRequestDto } from "@fsd/features/auth/sign-out";

export interface SignupRequestDto {
  password: string;
  name: string;
  email: string;
  phoneNumber?: string;
  birthDate: string;
}

export interface LoginRequestDto {
  email: string;
  password: string;
}

export interface AuthMessageResponseDto {
  message?: string;
}

export interface GoogleSignupRequestDto {
  tempToken: string;
  name: string;
  phoneNumber?: string;
  birthDate: string;
}

export interface GoogleLoginRequestDto {
  tempToken: string;
}

export interface GoogleCallbackRedirectQueryParamsDto {
  tempToken?: string;
  signupRequired?: string;
  connectedToLocal?: string;
  email?: string;
  name?: string;
  profileImageUrl?: string;
  error?: string;
  errorCode?: string;
}

export interface EmailVerificationConfirmRequestDto {
  email: string;
  verificationCode: string;
}

export interface EmailVerificationResendRequestDto {
  email: string;
}

export interface PasswordResetRequestDto {
  email: string;
}

export interface PasswordResetConfirmRequestDto {
  email: string;
  resetCode: string;
  newPassword: string;
}

export type AdminLoginRequestDto = LoginRequestDto;
