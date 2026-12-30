"use client";

import type { ReactNode } from "react";
import { configureAuth } from "../../bootstrap";
import { ToastEditorField, ToastViewerField } from "@fsd/shared/ui/rich-text";
import { useAuthSession } from "../../session";
import { MeetingRecordProvider } from "@fsd/_pages/archive/meeting-records";

configureAuth();

export default function MeetingRecordAdapter({ children }: { children: ReactNode }) {
  const session = useAuthSession();
  return (
    <MeetingRecordProvider session={session} Editor={ToastEditorField} Viewer={ToastViewerField}>
      {children}
    </MeetingRecordProvider>
  );
}
