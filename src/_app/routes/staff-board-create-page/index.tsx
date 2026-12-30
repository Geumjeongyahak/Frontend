"use client";

import { BoardCreatePageClient } from "@fsd/_pages/staff/board";
import { configureAuth } from "../../bootstrap";
import StaffSidebar from "../../navigation/staff-sidebar";
import { useAuthSession } from "../../session";
import { ToastEditorField } from "@fsd/shared/ui/rich-text";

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
