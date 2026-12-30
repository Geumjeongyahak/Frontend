"use client";

import { BoardListPageClient } from "@fsd/_pages/staff/board";
import { configureAuth } from "@fsd/_app/bootstrap";
import { useAuthSession } from "@/hooks/useAuthSession";

configureAuth();

import type { BoardType } from "@fsd/entities/content/channel";
type Props = { initialPage: number; initialBoardType?: BoardType };

export default function BoardListPageClientAdapter({ initialPage, initialBoardType }: Props) {
  const session = useAuthSession();
  return (
    <BoardListPageClient
      session={session}
      initialPage={initialPage}
      initialBoardType={initialBoardType}
    />
  );
}
