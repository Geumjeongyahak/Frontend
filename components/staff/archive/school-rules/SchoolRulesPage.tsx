"use client";

import { SchoolRulesPage } from "@fsd/_pages/archive/school-rules";
import { configureAuth } from "@fsd/_app/bootstrap";
import { useAuthSession } from "@/hooks/useAuthSession";
import ToastEditorField from "@/components/admin/posts/ToastEditorField";
import ToastViewerField from "@/components/admin/posts/ToastViewerField";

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
