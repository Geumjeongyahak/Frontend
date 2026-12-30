"use client";

import { ExchangeRequestDetailPage } from "@fsd/_pages/staff/exchange-request";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function Page() {
  const { status, user } = useAuthSession();
  return <ExchangeRequestDetailPage authStatus={status} user={user} />;
}
