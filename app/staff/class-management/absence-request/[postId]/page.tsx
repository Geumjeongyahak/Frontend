"use client";

import { AbsenceRequestDetailPage } from "@fsd/_pages/staff/absence-request";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function AbsencePostPage() {
  const { status, user } = useAuthSession();
  return <AbsenceRequestDetailPage authStatus={status} user={user} />;
}
