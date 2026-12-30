"use client";

import { SiteHeader } from "@fsd/widgets/navigation/site-header";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function Header() {
  const { status, signOut } = useAuthSession();
  return <SiteHeader status={status} signOut={signOut} />;
}
