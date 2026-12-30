"use client";

import { FinanceRequestDetailPage } from "@fsd/_pages/staff/purchase-request";
import { useAuthSession } from "../../session";

export default function FinanceRequestDetailPageAdapter({ requestId }: { requestId: number }) {
  const { user, status } = useAuthSession();
  return <FinanceRequestDetailPage requestId={requestId} authStatus={status} user={user} />;
}
