"use client";

import { BoardCreatePageClient } from "@fsd/_pages/staff/board";
import { configureAuth } from "@fsd/_app/bootstrap";
import StaffSidebar from "@/components/staff/common/StaffSidebar";
import { useAuthSession } from "@/hooks/useAuthSession";
import ToastEditorField from "@/components/admin/posts/ToastEditorField";

configureAuth();

type Props = { editPostId?: number; editChannelId?: number };

export default function BoardCreatePageClientAdapter({ editPostId, editChannelId }: Props) {
  const session = useAuthSession();
  return (
    <BoardCreatePageClient
      sidebar={<StaffSidebar />}
      session={session}
      editPostId={editPostId}
      editChannelId={editChannelId}
      EditorField={ToastEditorField}
    />
  );
}
