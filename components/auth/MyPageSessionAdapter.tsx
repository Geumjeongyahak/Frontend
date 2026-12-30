"use client";

import { setGoogleOAuthIntent } from "@/api/auth/googleOAuthState";
import { baseURL } from "@/api/client/publicClient";
import { useAuthSession } from "@/hooks/useAuthSession";
import { DesktopMyPage, MobileMyPage } from "@fsd/_pages/account/my-page";

function connectGoogleAccount() {
  setGoogleOAuthIntent("connect");
  window.location.assign(`${baseURL}/api/v1/auth/google`);
}

export function MyPageSessionAdapter({ onBack }: { onBack?: () => void }) {
  const session = useAuthSession();
  return onBack ? (
    <MobileMyPage session={session} onGoogleConnect={connectGoogleAccount} onBack={onBack} />
  ) : (
    <DesktopMyPage session={session} onGoogleConnect={connectGoogleAccount} />
  );
}
