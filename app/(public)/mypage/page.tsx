import styled from "styled-components";
import MyPage from "@fsd/_app/routes/account-my-page";
import MobileMyPage from "@fsd/_app/routes/mobile-account-my-page";
import { layout } from "@fsd/shared/config";

export default function Page() {
  return (
    <>
      <DesktopShell>
        <MyPage />
      </DesktopShell>
      <MobileShell>
        <MobileMyPage />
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
