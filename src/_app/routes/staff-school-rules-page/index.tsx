"use client";

import { SchoolRulesPage } from "@fsd/_pages/archive/school-rules";
import { configureAuth } from "../../bootstrap";
import { useAuthSession } from "../../session";
import { ToastEditorField, ToastViewerField } from "@fsd/shared/ui/rich-text";

configureAuth();

export default function SchoolRulesPageAdapter() {
  const session = useAuthSession();
  return (
    <SchoolRulesPage
      session={session}
      EditorField={ToastEditorField}
      ViewerField={ToastViewerField}
    />
  );
}
