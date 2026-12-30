"use client";

import { MyPageSessionAdapter } from "@/components/auth/MyPageSessionAdapter";
import { useAppBackNavigation } from "@/hooks/useAppBackNavigation";

export default function MobileMyPage() {
  const { handleBack } = useAppBackNavigation({ fallbackHref: "/" });
  return <MyPageSessionAdapter onBack={handleBack} />;
}
