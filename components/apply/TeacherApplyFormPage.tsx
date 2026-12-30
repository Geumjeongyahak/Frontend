"use client";

import { TeacherApplyFormPage as Page } from "@fsd/_pages/public/teacher-application";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function TeacherApplyFormPage() {
  const session = useAuthSession();
  return <Page session={session} />;
}
