"use client";

import type { ReactNode } from "react";
import ToastEditorField from "@/components/admin/posts/ToastEditorField";
import ToastViewerField from "@/components/admin/posts/ToastViewerField";
import { useAuthSession } from "@/hooks/useAuthSession";
import { MeetingRecordProvider } from "@fsd/_pages/archive/meeting-records";

export default function MeetingRecordAdapter({ children }: { children: ReactNode }) {
  const session = useAuthSession();
  return (
    <MeetingRecordProvider session={session} Editor={ToastEditorField} Viewer={ToastViewerField}>
      {children}
    </MeetingRecordProvider>
  );
}
