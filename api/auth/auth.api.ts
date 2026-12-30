import { configureAuth } from "@fsd/_app/bootstrap";
import { refreshSession } from "@fsd/entities/organization/user";
import type { RefreshTokenRequestDto } from "@fsd/entities/organization/user";
import { setTokens } from "@fsd/shared/api";

configureAuth();

export {
  signup,
  confirmEmailVerification,
  resendEmailVerification,
  requestPasswordReset,
  confirmPasswordReset,
  login,
  adminLogin,
} from "@fsd/features/auth/auth-by-email";
export {
  googleSignup,
  googleLogin,
  connectLocalAccount,
  connectGoogleToLocalAccount,
} from "@fsd/features/auth/auth-by-google";
export { logout, logoutAllDevices } from "@fsd/features/auth/sign-out";

export async function refreshToken(body: RefreshTokenRequestDto) {
  const tokens = await refreshSession(body);
  setTokens(tokens.accessToken, tokens.refreshToken);
  return tokens;
}
