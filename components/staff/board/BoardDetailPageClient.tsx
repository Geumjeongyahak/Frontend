"use client";

import { BoardDetailPageClient } from "@fsd/_pages/staff/board";
import { configureAuth } from "@fsd/_app/bootstrap";
import StaffSidebar from "@/components/staff/common/StaffSidebar";
import { useAuthSession } from "@/hooks/useAuthSession";
import ToastViewerField from "@/components/admin/posts/ToastViewerField";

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
