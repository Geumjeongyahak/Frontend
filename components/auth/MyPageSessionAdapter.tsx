"use client";

import { setGoogleOAuthIntent } from "@fsd/features/auth/auth-by-google";
import { baseURL } from "@fsd/shared/api";
import { useAuthSession } from "@fsd/_app/session";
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
