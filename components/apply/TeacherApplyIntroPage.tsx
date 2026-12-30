"use client";

import { TeacherApplyIntroPage as Page } from "@fsd/_pages/public/teacher-application";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function TeacherApplyIntroPage() {
  const session = useAuthSession();
  return <Page session={session} />;
}
