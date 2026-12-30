"use client";

import { configureAuth } from "@fsd/_app/bootstrap";
import { LoginPage } from "@fsd/_pages/auth/login";

configureAuth();

export default function LoginForm({ returnTo }: { returnTo?: string }) {
  return <LoginPage returnTo={returnTo} />;
}
