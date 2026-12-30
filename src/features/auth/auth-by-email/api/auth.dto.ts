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

export type AdminLoginRequestDto = LoginRequestDto;

export interface AuthMessageResponseDto {
  message?: string;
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
