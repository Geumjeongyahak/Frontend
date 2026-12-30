"use client";

import { BoardDetailPageClient } from "@fsd/_pages/staff/board";
import { configureAuth } from "../../bootstrap";
import StaffSidebar from "../../navigation/staff-sidebar";
import { useAuthSession } from "../../session";
import { ToastViewerField } from "@fsd/shared/ui/rich-text";

configureAuth();

type Props = { postId: number; channelId?: number; allowPublicNotice?: boolean };

export default function BoardDetailPageClientAdapter({
  postId,
  channelId,
  allowPublicNotice,
}: Props) {
  const session = useAuthSession();
  return (
    <BoardDetailPageClient
      sidebar={<StaffSidebar />}
      session={session}
      postId={postId}
      channelId={channelId}
      allowPublicNotice={allowPublicNotice}
      ViewerField={ToastViewerField}
    />
  );
}
