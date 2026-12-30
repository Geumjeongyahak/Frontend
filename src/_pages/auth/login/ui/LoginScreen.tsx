"use client";

import styled from "styled-components";
import { layout } from "@fsd/shared/config";
import { LoginPage } from "./LoginPage";
import { MobileLoginPage } from "./MobileLoginPage";

export function LoginScreen({ returnTo }: { returnTo?: string }) {
  return (
    <>
      <DesktopShell>
        <LoginPage returnTo={returnTo} />
      </DesktopShell>
      <MobileShell>
        <MobileLoginPage />
      </MobileShell>
    </>
  );
}

const DesktopShell = styled.div`
  display: block;

  @media (max-width: ${layout.breakpointMobile}) {
    display: none;
  }
`;

const MobileShell = styled.div`
  display: none;

  @media (max-width: ${layout.breakpointMobile}) {
    display: block;
  }
`;
