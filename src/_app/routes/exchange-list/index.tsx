"use client";

import { ExchangeRequestListPage } from "@fsd/_pages/staff/exchange-request";
import { useAuthSession } from "../../session";

export default function ExchangeListPageClient() {
  const { status } = useAuthSession();
  return <ExchangeRequestListPage authStatus={status} />;
}
