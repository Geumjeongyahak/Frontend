"use client";

import { configureAuth } from "@fsd/_app/bootstrap";
import { LoginPage } from "@fsd/_pages/auth/login";
import { getSafeLoginReturnTo } from "@/lib/navigation/loginRedirect";

configureAuth();

export default function LoginForm({ returnTo }: { returnTo?: string }) {
  return <LoginPage returnTo={returnTo} resolveReturnTo={getSafeLoginReturnTo} />;
}
