import type { ReactNode } from "react";
import styled from "styled-components";
import { canAccessAdmin } from "@fsd/entities/organization/user";
import type { BoardSession } from "../model/boardSession";
import { StaffSidebar } from "@fsd/widgets/navigation/staff-sidebar";
import { colors, layout } from "@fsd/shared/config";

type BoardShellProps = {
  children: ReactNode;
  session: BoardSession;
};

export default function BoardShell({ children, session }: BoardShellProps) {
  return (
    <Main>
      <Stage>
        <StaffSidebar hasAdminAccess={canAccessAdmin(session.status, session.user?.role)} />
        <Content>{children}</Content>
      </Stage>
    </Main>
  );
}

const Main = styled.main`
  min-height: calc(100vh - ${layout.headerHeight});
  background-color: ${colors.white};
`;

const Stage = styled.div`
  display: flex;
  width: 100%;
  max-width: 80rem;
  min-height: calc(100vh - ${layout.headerHeight});
  margin: 0 auto;
  background-color: ${colors.white};

  @media (min-width: 120rem) {
    max-width: 120rem;
    min-height: calc(100vh - 7.1875rem);
  }

  @media (max-width: ${layout.breakpointTablet}) {
    flex-direction: column;
  }
`;

const Content = styled.section`
  flex: 1;
  min-width: 0;
`;
