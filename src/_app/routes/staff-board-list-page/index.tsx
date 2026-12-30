"use client";

import { BoardListPageClient } from "@fsd/_pages/staff/board";
import { configureAuth } from "../../bootstrap";
import StaffSidebar from "../../navigation/staff-sidebar";
import { useAuthSession } from "../../session";

configureAuth();

import type { BoardType } from "@fsd/entities/content/channel";
type Props = { initialPage: number; initialBoardType?: BoardType };

export default function BoardListPageClientAdapter({ initialPage, initialBoardType }: Props) {
  const session = useAuthSession();
  return (
    <BoardListPageClient
      sidebar={<StaffSidebar />}
      session={session}
      initialPage={initialPage}
      initialBoardType={initialBoardType}
    />
  );
}
