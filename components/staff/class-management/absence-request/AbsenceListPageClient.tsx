"use client";

import { AbsenceRequestListPage } from "@fsd/_pages/staff/absence-request";
import { useAuthSession } from "@fsd/_app/session";

export default function AbsenceListPageClient() {
  const { status } = useAuthSession();
  return <AbsenceRequestListPage authStatus={status} />;
}
