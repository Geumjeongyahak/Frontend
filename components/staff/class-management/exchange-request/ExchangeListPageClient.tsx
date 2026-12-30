"use client";

import { ExchangeRequestListPage } from "@fsd/_pages/staff/exchange-request";
import { useAuthSession } from "@fsd/_app/session";

export default function ExchangeListPageClient() {
  const { status } = useAuthSession();
  return <ExchangeRequestListPage authStatus={status} />;
}
