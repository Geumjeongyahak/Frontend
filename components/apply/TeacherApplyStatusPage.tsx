"use client";

import { TeacherApplyStatusPage as Page } from "@fsd/_pages/public/teacher-application";
import { useAuthSession } from "@fsd/_app/session";

export default function TeacherApplyStatusPage() {
  const session = useAuthSession();
  return <Page session={session} />;
}
