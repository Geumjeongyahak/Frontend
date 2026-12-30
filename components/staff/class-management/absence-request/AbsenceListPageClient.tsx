"use client";

import { AbsenceRequestListPage } from "@fsd/_pages/staff/absence-request";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function AbsenceListPageClient() {
  const { status } = useAuthSession();
  return <AbsenceRequestListPage authStatus={status} />;
}
