"use client";

import { MyPageSessionAdapter } from "@/components/auth/MyPageSessionAdapter";
import { useAppBackNavigation } from "@fsd/shared/lib";

export default function MobileMyPage() {
  const { handleBack } = useAppBackNavigation({ fallbackHref: "/" });
  return <MyPageSessionAdapter onBack={handleBack} />;
}
