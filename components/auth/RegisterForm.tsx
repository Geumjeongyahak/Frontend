"use client";

import { configureAuth } from "@fsd/_app/bootstrap";
import { RegisterPage } from "@fsd/_pages/auth/register";
import { getSignupErrorMessage } from "@/components/auth/authErrorMessages";
import { setPendingEmailVerificationEmail } from "@/components/auth/emailVerificationSession";
import { formatPhoneNumber } from "@/utils/phoneNumber";

configureAuth();

export default function RegisterForm() {
  return (
    <RegisterPage
      onPendingEmail={setPendingEmailVerificationEmail}
      getSignupErrorMessage={getSignupErrorMessage}
      formatPhoneNumber={formatPhoneNumber}
    />
  );
}
