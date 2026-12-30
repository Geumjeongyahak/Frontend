"use client";

import { ExchangeAcceptedPage } from "@fsd/_pages/staff/exchange-request";
import { useAuthSession } from "@fsd/_app/session";

export default function Page() {
  const { status, user } = useAuthSession();
  return <ExchangeAcceptedPage authStatus={status} user={user} />;
}
