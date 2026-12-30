"use client";

import { useAuthSession } from "@fsd/entities/organization/user";
import { clearLocalSession, logout } from "@fsd/features/auth/sign-out";
import { SiteHeader } from "@fsd/widgets/navigation/site-header";

const sessionActions = { clearLocalSession, logout };

export function AppSiteHeader() {
  const { status, signOut } = useAuthSession(sessionActions);
  return <SiteHeader status={status} signOut={signOut} />;
}
