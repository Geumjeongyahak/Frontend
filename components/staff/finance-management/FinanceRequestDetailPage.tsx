"use client";

import { FinanceRequestDetailPage } from "@fsd/_pages/staff/purchase-request";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function FinanceRequestDetailPageAdapter({ requestId }: { requestId: number }) {
  const { user, status } = useAuthSession();
  return <FinanceRequestDetailPage requestId={requestId} authStatus={status} user={user} />;
}
