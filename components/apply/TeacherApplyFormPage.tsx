"use client";

import { TeacherApplyFormPage as Page } from "@fsd/_pages/public/teacher-application";
import { useAuthSession } from "@fsd/_app/session";

export default function TeacherApplyFormPage() {
  const session = useAuthSession();
  return <Page session={session} />;
}
