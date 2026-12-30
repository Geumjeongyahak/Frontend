"use client";

import AccountMyPage from "../account-my-page";
import { useAppBackNavigation } from "@fsd/shared/lib";

export default function MobileMyPage() {
  const { handleBack } = useAppBackNavigation({ fallbackHref: "/" });
  return <AccountMyPage onBack={handleBack} />;
}
