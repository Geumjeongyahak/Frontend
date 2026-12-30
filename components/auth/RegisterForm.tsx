"use client";

import { configureAuth } from "@fsd/_app/bootstrap";
import { RegisterPage } from "@fsd/_pages/auth/register";

configureAuth();

export default function RegisterForm() {
  return <RegisterPage />;
}
