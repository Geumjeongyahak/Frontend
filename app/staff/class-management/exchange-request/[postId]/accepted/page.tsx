"use client";

import { ExchangeAcceptedPage } from "@fsd/_pages/staff/exchange-request";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function Page() {
  const { status, user } = useAuthSession();
  return <ExchangeAcceptedPage authStatus={status} user={user} />;
}
