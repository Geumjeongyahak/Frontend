"use client";

import styled from "styled-components";
import { layout } from "@fsd/shared/config";
import { RegisterPage } from "./RegisterPage";
import { MobileRegisterPage } from "./MobileRegisterPage";

export function RegisterScreen() {
  return (
    <>
      <DesktopShell>
        <RegisterPage />
      </DesktopShell>
      <MobileShell>
        <MobileRegisterPage />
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
