"use client";

import { ExchangeRequestListPage } from "@fsd/_pages/staff/exchange-request";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function ExchangeListPageClient() {
  const { status } = useAuthSession();
  return <ExchangeRequestListPage authStatus={status} />;
}
