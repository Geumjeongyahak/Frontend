"use client";

import { AbsenceRequestDetailPage } from "@fsd/_pages/staff/absence-request";
import { useAuthSession } from "@fsd/_app/session";

export default function AbsencePostPage() {
  const { status, user } = useAuthSession();
  return <AbsenceRequestDetailPage authStatus={status} user={user} />;
}
