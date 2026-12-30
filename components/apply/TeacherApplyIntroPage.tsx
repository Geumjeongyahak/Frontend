"use client";

import { TeacherApplyIntroPage as Page } from "@fsd/_pages/public/teacher-application";
import { useAuthSession } from "@fsd/_app/session";

export default function TeacherApplyIntroPage() {
  const session = useAuthSession();
  return <Page session={session} />;
}
