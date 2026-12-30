export {
  signup,
  confirmEmailVerification,
  resendEmailVerification,
  requestPasswordReset,
  confirmPasswordReset,
  login,
  adminLogin,
} from "./api/auth.api";
export type {
  SignupRequestDto,
  LoginRequestDto,
  AdminLoginRequestDto,
  AuthMessageResponseDto,
  EmailVerificationConfirmRequestDto,
  EmailVerificationResendRequestDto,
  PasswordResetRequestDto,
  PasswordResetConfirmRequestDto,
} from "./api/auth.dto";

export { getSignupErrorMessage, getVerificationStatusMessage } from "./model/authErrorMessages";
export {
  getPendingEmailVerificationEmail,
  setPendingEmailVerificationEmail,
  clearPendingEmailVerificationEmail,
} from "./model/emailVerificationSession";
