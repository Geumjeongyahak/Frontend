"use client";

import { FinanceRequestCreatePage } from "@fsd/_pages/staff/purchase-request";
import { useAuthSession } from "../../session";

export default function FinanceRequestCreatePageAdapter() {
  const { user, status } = useAuthSession();
  return <FinanceRequestCreatePage user={user} authStatus={status} />;
}
