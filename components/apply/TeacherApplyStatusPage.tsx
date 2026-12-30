"use client";

import { TeacherApplyStatusPage as Page } from "@fsd/_pages/public/teacher-application";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function TeacherApplyStatusPage() {
  const session = useAuthSession();
  return <Page session={session} />;
}
